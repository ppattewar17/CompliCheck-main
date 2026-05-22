import os
import base64
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from jinja2 import Environment, FileSystemLoader
from playwright.sync_api import sync_playwright

from ..database import get_db
from .. import models

router = APIRouter(
    prefix="/report",
    tags=["Report"]
)

# Law Mapping Dictionary
LAW_CITATIONS = {
    "missing_mrp": "Legal Metrology (Packaged Commodities) Rules 2011, Rule 6(1)",
    "missing_fssai": "Food Safety and Standards Act 2006, Section 26(2)(e)",
    "missing_net_quantity": "Legal Metrology Act 2009, Section 18",
    "missing_manufacturer": "Legal Metrology Rules 2011, Rule 6(1)(f)",
    "missing_expiry": "Food Safety and Standards (Packaging and Labelling) Regulations, 2011",
    "deceptive_pattern": "Consumer Protection Act 2019, Section 2(47) (Unfair Trade Practices)"
}

def capture_screenshot(url: str) -> str:
    """Captures a screenshot of the URL and returns it as a base64 string."""
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page()
            # Try to navigate, wait for network idle with a short timeout
            page.goto(url, wait_until="networkidle", timeout=10000)
            screenshot_bytes = page.screenshot(type="jpeg", quality=80)
            browser.close()
            return base64.b64encode(screenshot_bytes).decode("utf-8")
    except Exception as e:
        print(f"Failed to capture screenshot for {url}: {e}")
        return ""

def map_citation(rule_name: str) -> str:
    """Maps an internal rule name to a legal citation."""
    rule_lower = rule_name.lower()
    
    # Check exact matches or substrings
    for key, citation in LAW_CITATIONS.items():
        if key in rule_lower or key.replace('_', ' ') in rule_lower:
            return citation
            
    # Check for deceptive patterns (often reported as "Deceptive Pattern: <name>")
    if "deceptive" in rule_lower:
        return LAW_CITATIONS["deceptive_pattern"]
        
    return "Refer to standard Consumer Protection guidelines."

@router.get("/{product_id}")
def generate_pdf_report(product_id: int, db: Session = Depends(get_db)):
    # 1. Fetch data from DB
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    extracted = db.query(models.ExtractedFields).filter(models.ExtractedFields.product_id == product_id).first()
    compliance = db.query(models.Compliance).filter(models.Compliance.product_id == product_id).first()
    violations = db.query(models.Violation).filter(models.Violation.product_id == product_id).all()

    # 2. Extract Data to dicts
    extracted_dict = {}
    if extracted:
        # Ignore internal SQLAlchemy state and ID fields
        extracted_dict = {
            c.name: getattr(extracted, c.name) 
            for c in extracted.__table__.columns 
            if c.name not in ['id', 'product_id']
        }
    
    violations_list = []
    for v in violations:
        violations_list.append({
            "rule": v.rule,
            "description": v.description,
            "solution": v.solution,
            "citation": map_citation(v.rule)
        })

    # 3. Take screenshot if URL is present in image_url or description
    screenshot_data = ""
    product_url = ""
    target_url = product.image_url if product.image_url and product.image_url.startswith("http") else None
    if not target_url and product.description and product.description.startswith("http"):
        target_url = product.description.strip()
        
    if target_url:
        product_url = target_url
        screenshot_data = capture_screenshot(target_url)

    # 4. Render HTML Template
    template_dir = os.path.join(os.path.dirname(__file__), '..', 'templates')
    env = Environment(loader=FileSystemLoader(template_dir))
    
    try:
        template = env.get_template("report.html")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Template loading error: {e}")

    html_content = template.render(
        product=product,
        product_url=product_url,
        extracted_fields=extracted_dict,
        compliance=compliance or {"score": 0, "status": "Unknown", "risk_level": "Unknown"},
        violations=violations_list,
        current_date=datetime.now().strftime("%B %d, %Y - %I:%M %p"),
        screenshot_data=screenshot_data
    )

    # 5. Generate PDF using Playwright
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page()
            page.set_content(html_content, wait_until="networkidle")
            pdf_bytes = page.pdf(format="A4", print_background=True)
            browser.close()
            
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=CompliCheck_Report_{product_id}.pdf"
            }
        )
    except Exception as e:
        print(f"PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate PDF. Error: {e}")
