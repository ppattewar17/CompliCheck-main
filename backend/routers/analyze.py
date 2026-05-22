from fastapi import APIRouter, Depends, File, UploadFile, Form, HTTPException
from sqlalchemy.orm import Session
import asyncio
from ..database import get_db
from .. import schemas, models
from ..services.llm import extract_product_data_from_image, extract_product_data_from_text, extract_product_data_from_images_and_text, generate_compliance_feedback
from ..services.scraper import scrape_product_url
from ..services.compliance import check_compliance
from ..services.cross_platform import check_external_platforms

router = APIRouter(
    prefix="/api/analyze",
    tags=["Analyze"]
)

@router.post("/")
async def analyze_product(
    url: str = Form(None),
    image: UploadFile = File(None),
    db: Session = Depends(get_db)
):
    if not url and not image:
        raise HTTPException(status_code=400, detail="Must provide URL or image")


    image_url = None
    name = "Uploaded Product"
    description = ""
    
    # 1. Extraction
    try:
        if image:
            image_bytes = await image.read()
            extracted_data = extract_product_data_from_image(image_bytes)
            name = extracted_data.get("product_name") or image.filename
        elif url:
            scraped = scrape_product_url(url)
            if "error" in scraped:
                raise HTTPException(status_code=400, detail=f"Scraping failed: {scraped['error']}")
            
            name = scraped.get("name", "Unknown from URL")
            description = scraped.get("description", "")
            image_url = scraped.get("image_url", url)
            gallery = scraped.get("gallery", [])
            
            if gallery:
                extracted_data = extract_product_data_from_images_and_text(gallery, description)
            else:
                extracted_data = extract_product_data_from_text(description)
                
        # Default net_quantity to 1 if missing
        net_qty = extracted_data.get("net_quantity")
        if not net_qty or str(net_qty).strip().lower() in ["null", "none", "", "not found", "n/a"]:
            extracted_data["net_quantity"] = "1"
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI Extraction failed: {str(e)}")
        
    # 2. Compliance checking
    category = extracted_data.get("category", "Other")
    score, risk_level, status, violations_list = check_compliance(category, extracted_data)
    
    # 2.5 Adding deceptive patterns to violations
    for dp in extracted_data.get("deceptive_patterns", []):
        pattern_name = dp.get("pattern", "Unknown")
        description = dp.get("description", "Potential deceptive practice detected.")
        violations_list.append({
            "rule": f"Deceptive Pattern: {pattern_name}",
            "description": description
        })
        
    # 2.8 Cross Platform Checks
    try:
        # external_inconsistencies = await asyncio.to_thread(check_external_platforms, name, extracted_data.get("mrp"))
        external_inconsistencies = []
        if external_inconsistencies:
            score = max(0, score - 30)
            risk_level = "High Risk"
            status = "Fail"
            violations_list.extend(external_inconsistencies)
    except Exception as e:
        print(f"Cross platform error: {e}")

    
    # 3. Explanation and Solutions from LLM
    try:
        feedback = generate_compliance_feedback(extracted_data, violations_list)
        explanation = feedback.get("explanation", "Error parsing explanation.")
        solutions = feedback.get("solutions", {})
    except Exception as e:
        explanation = f"Error generating AI feedback: {e}"
        solutions = {}
    
    # Inject solutions into existing violations
    for viol in violations_list:
        viol["solution"] = solutions.get(viol["rule"], "Please refer to standard compliance guidelines for remediation.")

    if violations_list:
        violations_list.append({"rule": "AI Explanation", "description": explanation, "solution": "No specific solution, this is a general explanation."})

    # 4. Save to Database
    db_product = models.Product(name=name, category=category, image_url=image_url, description=description)
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    
    db_fields = models.ExtractedFields(
        product_id=db_product.id,
        mrp=extracted_data.get("mrp"),
        net_quantity=extracted_data.get("net_quantity"),
        manufacturer=extracted_data.get("manufacturer"),
        expiry_date=extracted_data.get("expiry_date"),
        fssai_license=extracted_data.get("fssai_license"),
        ingredients_list=extracted_data.get("ingredients_list"),
        bis_certification=extracted_data.get("bis_certification"),
        warnings_or_instructions=extracted_data.get("warnings_or_instructions")
    )
    db.add(db_fields)
    
    db_comp = models.Compliance(
        product_id=db_product.id,
        score=score,
        risk_level=risk_level,
        status=status
    )
    db.add(db_comp)
    
    for viol in violations_list:
        db_viol = models.Violation(
            product_id=db_product.id, 
            rule=viol["rule"], 
            description=viol["description"],
            solution=viol.get("solution")
        )
        db.add(db_viol)
        
    db.commit()
    
    return {"product_id": db_product.id, "message": "Analysis completed successfully"}
