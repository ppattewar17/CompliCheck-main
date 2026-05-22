from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..database import get_db
from .. import schemas, models
from typing import List
from sqlalchemy import func

router = APIRouter(
    prefix="/api/products",
    tags=["Products"]
)

@router.get("/", response_model=List[schemas.ProductModel])
def get_products(db: Session = Depends(get_db)):
    products = db.query(models.Product).order_by(models.Product.id.desc()).all()
    return products

@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    total = db.query(models.Product).count()
    passing = db.query(models.Compliance).filter(models.Compliance.status == "Pass").count()
    
    compliance_percent = (passing / total * 100) if total > 0 else 0
    
    violations_count = db.query(models.Violation).count()
    
    return {
        "total_products": total,
        "compliance_percent": round(compliance_percent, 1),
        "violations_count": violations_count
    }

@router.get("/{product_id}", response_model=schemas.ProductModel)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product

@router.get("/surveillance/stats")
def get_surveillance_stats(db: Session = Depends(get_db)):
    # 1. Category Violations
    category_data = db.query(
        models.Product.category,
        func.count(models.Violation.id).label("violations")
    ).outerjoin(models.Violation, models.Product.id == models.Violation.product_id).group_by(models.Product.category).all()
    
    categories = [{"name": row.category or "Unknown", "value": row.violations} for row in category_data if row.violations > 0]
    
    # 2. Seller Intelligence (Top Offenders)
    seller_data = db.query(
        models.ExtractedFields.manufacturer,
        func.count(models.Violation.id).label("violations")
    ).join(models.Product, models.Product.id == models.ExtractedFields.product_id).join(
        models.Violation, models.Violation.product_id == models.Product.id
    ).group_by(models.ExtractedFields.manufacturer).all()
    
    sellers = [{"name": row.manufacturer or "Unknown Manufacturer", "value": row.violations} for row in seller_data if row.violations > 0]
    sellers = sorted(sellers, key=lambda x: x["value"], reverse=True)[:5]
    
    return {
        "categories": categories,
        "top_offenders": sellers
    }

@router.delete("/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    try:
        # Delete related records (cascade delete in correct order)
        # 1. Delete violations
        db.query(models.Violation).filter(models.Violation.product_id == product_id).delete(synchronize_session=False)
        
        # 2. Delete compliance records
        db.query(models.Compliance).filter(models.Compliance.product_id == product_id).delete(synchronize_session=False)
        
        # 3. Delete extracted fields
        db.query(models.ExtractedFields).filter(models.ExtractedFields.product_id == product_id).delete(synchronize_session=False)
        
        # 4. Delete bulk job product references
        db.query(models.BulkJobProduct).filter(models.BulkJobProduct.product_id == product_id).delete(synchronize_session=False)
        
        # 5. Delete flagged product records
        db.query(models.FlaggedProduct).filter(models.FlaggedProduct.product_id == product_id).delete(synchronize_session=False)
        
        # 6. Finally delete the product itself
        db.delete(product)
        db.commit()
        
        return {"message": "Product deleted successfully", "product_id": product_id}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting product: {str(e)}")

