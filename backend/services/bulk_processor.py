import pandas as pd
import time
from sqlalchemy.orm import Session
from ..database import SessionLocal
from .. import models
from .llm import extract_product_data_from_text, extract_product_data_from_images_and_text, generate_compliance_feedback
from .scraper import scrape_product_url
from .compliance import check_compliance
import logging

logger = logging.getLogger(__name__)

def process_product(db: Session, job_product: models.BulkJobProduct):
    max_retries = 3
    retry_delay = 2

    for attempt in range(max_retries):
        try:
            url = job_product.url_or_image_path
            name = job_product.product_name or "Uploaded Product"
            description = ""
            image_url = None
            
            # 1. Extraction (assuming URLs for bulk for now based on typical use case, or fallback to text)
            scraped = {"error": "Invalid URL"}
            if url and str(url).startswith("http"):
                scraped = scrape_product_url(url)
                
            if "error" not in scraped:
                name = scraped.get("name", name)
                description = scraped.get("description", "")
                image_url = scraped.get("image_url", url)
                gallery = scraped.get("gallery", [])
                
                if gallery:
                    extracted_data = extract_product_data_from_images_and_text(gallery, description)
                else:
                    extracted_data = extract_product_data_from_text(description)
            else:
                # Fallback if not a URL or scraping failed
                extracted_data = extract_product_data_from_text(f"Product Name: {name}")

            # Default net_quantity to 1 if missing
            net_qty = extracted_data.get("net_quantity")
            if not net_qty or str(net_qty).strip().lower() in ["null", "none", "", "not found", "n/a"]:
                extracted_data["net_quantity"] = "1"

            # 2. Compliance checking
            category = extracted_data.get("category", "Other")
            score, risk_level, status, violations_list = check_compliance(category, extracted_data)
            
            # 2.5 Adding deceptive patterns to violations
            for dp in extracted_data.get("deceptive_patterns", []):
                pattern_name = dp.get("pattern", "Unknown")
                pattern_desc = dp.get("description", "Potential deceptive practice detected.")
                violations_list.append({
                    "rule": f"Deceptive Pattern: {pattern_name}",
                    "description": pattern_desc
                })

            # 3. Explanation and Solutions from LLM
            try:
                feedback = generate_compliance_feedback(extracted_data, violations_list)
                explanation = feedback.get("explanation", "Error parsing explanation.")
                solutions = feedback.get("solutions", {})
            except Exception as e:
                explanation = f"Error generating AI feedback: {e}"
                solutions = {}
            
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

            # Update BulkJobProduct
            job_product.product_id = db_product.id
            job_product.status = "success"
            db.commit()
            return  # Success, exit retry loop

        except Exception as e:
            error_str = str(e).lower()
            if "429" in error_str or "rate limit" in error_str or "rate_limit" in error_str:
                if attempt < max_retries - 1:
                    logger.warning(f"Rate limit hit for product {job_product.id}, retrying in {retry_delay}s...")
                    time.sleep(retry_delay)
                    retry_delay *= 2
                    continue
            
            # Exhausted retries or non-retryable error
            logger.error(f"Error processing bulk product {job_product.id}: {e}")
            job_product.status = "failed"
            job_product.error_message = str(e)
            db.commit()
            return

def run_bulk_job(job_id: int, file_path: str):
    db = SessionLocal()
    try:
        job = db.query(models.BulkJob).filter(models.BulkJob.id == job_id).first()
        if not job:
            return
        
        job.status = "processing"
        db.commit()

        # Parse CSV
        df = pd.read_csv(file_path)
        
        for index, row in df.iterrows():
            product_name = str(row.get("product_name", f"Product {index+1}"))
            url_or_path = str(row.get("url_or_image_path", ""))

            job_product = models.BulkJobProduct(
                job_id=job.id,
                product_name=product_name,
                url_or_image_path=url_or_path,
                status="processing"
            )
            db.add(job_product)
            db.commit()
            db.refresh(job_product)

            # Process it
            process_product(db, job_product)

            # Update count
            job.processed_products += 1
            db.commit()
            
            # Optional sleep to avoid hitting API rate limits too hard
            time.sleep(3)

        job.status = "completed"
        db.commit()

    except Exception as e:
        logger.error(f"Bulk job {job_id} failed: {e}")
        job = db.query(models.BulkJob).filter(models.BulkJob.id == job_id).first()
        if job:
            job.status = "failed"
            db.commit()
    finally:
        db.close()
