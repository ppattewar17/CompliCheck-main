from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from sse_starlette.sse import EventSourceResponse
import pandas as pd
import tempfile
import asyncio
import os
import io
import json

from ..database import get_db
from .. import schemas, models
from ..services.bulk_processor import run_bulk_job

router = APIRouter(
    prefix="/api/bulk",
    tags=["Bulk"]
)

@router.post("/upload")
async def upload_bulk_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    if not file.filename.endswith(('.csv', '.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Only CSV and Excel files are supported")
    
    # Read to validate and get row count
    contents = await file.read()
    try:
        if file.filename.endswith('.csv'):
            df = pd.read_csv(io.BytesIO(contents))
        else:
            df = pd.read_excel(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")

    if "product_name" not in df.columns or "url_or_image_path" not in df.columns:
        raise HTTPException(status_code=400, detail="File must contain 'product_name' and 'url_or_image_path' columns")
        
    total_products = len(df)
    
    if total_products == 0:
        raise HTTPException(status_code=400, detail="File is empty")

    # Save to temp file for background task to pick up
    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".csv")
    df.to_csv(temp_file.name, index=False)
    
    # Create Job in DB
    job = models.BulkJob(
        filename=file.filename,
        total_products=total_products,
        status="pending"
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # Start background task
    background_tasks.add_task(run_bulk_job, job.id, temp_file.name)

    return {"job_id": job.id, "message": "Bulk job started"}


@router.get("/{job_id}/stream")
async def stream_bulk_progress(job_id: int, db: Session = Depends(get_db)):
    async def event_generator():
        while True:
            # Re-fetch from DB
            db_session = next(get_db())
            try:
                job = db_session.query(models.BulkJob).filter(models.BulkJob.id == job_id).first()
                if not job:
                    yield {"event": "error", "data": "Job not found"}
                    break
                    
                data = {
                    "id": job.id,
                    "status": job.status,
                    "processed": job.processed_products,
                    "total": job.total_products
                }
                
                yield {"event": "progress", "data": json.dumps(data)}
                
                if job.status in ["completed", "failed"]:
                    break
            finally:
                db_session.close()
                
            await asyncio.sleep(1)

    return EventSourceResponse(event_generator())


@router.get("/{job_id}")
async def get_bulk_job_results(job_id: int, db: Session = Depends(get_db)):
    job = db.query(models.BulkJob).filter(models.BulkJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    results = []
    for jp in job.products:
        prod_data = {
            "id": jp.id,
            "product_id": jp.product_id,
            "product_name": jp.product_name,
            "url_or_image_path": jp.url_or_image_path,
            "status": jp.status,
            "error_message": jp.error_message
        }
        
        if jp.product:
            prod_data["compliance"] = {
                "score": jp.product.compliance.score if jp.product.compliance else None,
                "risk_level": jp.product.compliance.risk_level if jp.product.compliance else "Unknown",
                "status": jp.product.compliance.status if jp.product.compliance else "Unknown"
            }
            if jp.product.violations:
                prod_data["top_violations"] = [v.rule for v in jp.product.violations[:2]]
            else:
                prod_data["top_violations"] = []
                
        results.append(prod_data)
        
    return {
        "job": {
            "id": job.id,
            "filename": job.filename,
            "status": job.status,
            "processed": job.processed_products,
            "total": job.total_products,
            "created_at": job.created_at
        },
        "products": results
    }
