import uuid
import hashlib
from datetime import datetime, timedelta
from typing import Dict, Any
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models

router = APIRouter(
    prefix="/regulator",
    tags=["Regulator"]
)

# In-memory token storage for demo simplicity
# Format: { token_str: {"username": "regulator", "role": "regulator", "expires": datetime} }
ACTIVE_TOKENS: Dict[str, Any] = {}

class LoginRequest(BaseModel):
    username: str
    password: str

class FlagRequest(BaseModel):
    reason: str

def verify_token(x_regulator_token: str = Header(None)):
    if not x_regulator_token:
        raise HTTPException(status_code=401, detail="Missing X-Regulator-Token header")
    
    session = ACTIVE_TOKENS.get(x_regulator_token)
    if not session:
        raise HTTPException(status_code=401, detail="Invalid token")
        
    if datetime.utcnow() > session["expires"]:
        del ACTIVE_TOKENS[x_regulator_token]
        raise HTTPException(status_code=401, detail="Token expired")
        
    return session

@router.post("/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.RegulatorSession).filter(models.RegulatorSession.username == req.username).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
        
    # Check sha256 hash
    pwd_hash = hashlib.sha256(req.password.encode()).hexdigest()
    if pwd_hash != user.password_hash:
        raise HTTPException(status_code=401, detail="Invalid credentials")
        
    token = str(uuid.uuid4())
    ACTIVE_TOKENS[token] = {
        "username": user.username,
        "role": user.role,
        "expires": datetime.utcnow() + timedelta(hours=24)
    }
    
    return {"token": token, "role": user.role}

@router.get("/dashboard")
def get_dashboard(session: dict = Depends(verify_token), db: Session = Depends(get_db)):
    products = db.query(models.Product).all()
    
    high_risk = 0
    medium_risk = 0
    safe = 0
    
    violation_counts = {}
    dashboard_products = []
    
    # Fetch flagged product IDs
    flagged_records = db.query(models.FlaggedProduct).all()
    flagged_ids = {f.product_id for f in flagged_records}
    
    for p in products:
        comp = db.query(models.Compliance).filter(models.Compliance.product_id == p.id).first()
        score = comp.score if comp else 0
        risk = comp.risk_level if comp else "Unknown"
        
        if risk == "High Risk": high_risk += 1
        elif risk == "Medium Risk": medium_risk += 1
        elif risk == "Safe": safe += 1
        
        viols = db.query(models.Violation).filter(models.Violation.product_id == p.id).all()
        viols_filtered = [v for v in viols if v.rule != "AI Explanation"]
        
        for v in viols_filtered:
            violation_counts[v.rule] = violation_counts.get(v.rule, 0) + 1
            
        top_viol = viols_filtered[0].rule if viols_filtered else "None"
        
        # Extract domain
        source_url = p.image_url or (p.description if p.description and p.description.startswith('http') else None)
        if source_url:
            parsed = urlparse(source_url)
            domain = parsed.netloc.replace("www.", "")
        else:
            domain = "Image upload"
            
        dashboard_products.append({
            "id": p.id,
            "product_name": p.name,
            "category": p.category,
            "source_url": source_url,
            "platform": domain,
            "compliance_score": score,
            "risk_level": risk,
            "created_at": p.created_at,
            "top_violation": top_viol,
            "flagged": p.id in flagged_ids
        })
        
    dashboard_products.sort(key=lambda x: x["compliance_score"])
    
    most_common = max(violation_counts.items(), key=lambda x: x[1])[0] if violation_counts else "None"
    
    return {
        "total_products_scanned": len(products),
        "high_risk_count": high_risk,
        "medium_risk_count": medium_risk,
        "safe_count": safe,
        "most_common_violation": most_common,
        "products": dashboard_products
    }

@router.post("/flag/{product_id}")
def flag_product(product_id: int, req: FlagRequest, session: dict = Depends(verify_token), db: Session = Depends(get_db)):
    existing = db.query(models.FlaggedProduct).filter(models.FlaggedProduct.product_id == product_id).first()
    if not existing:
        flag = models.FlaggedProduct(
            product_id=product_id,
            reason=req.reason,
            flagged_by=session["username"]
        )
        db.add(flag)
        db.commit()
    return {"success": True, "flagged_at": datetime.utcnow()}

@router.delete("/flag/{product_id}")
def unflag_product(product_id: int, session: dict = Depends(verify_token), db: Session = Depends(get_db)):
    existing = db.query(models.FlaggedProduct).filter(models.FlaggedProduct.product_id == product_id).first()
    if existing:
        db.delete(existing)
        db.commit()
    return {"success": True}

@router.get("/violators")
def get_violators(session: dict = Depends(verify_token), db: Session = Depends(get_db)):
    products = db.query(models.Product).all()
    
    sellers = {}
    
    for p in products:
        comp = db.query(models.Compliance).filter(models.Compliance.product_id == p.id).first()
        if not comp: continue
        
        # Extract domain
        source_url = p.image_url or (p.description if p.description and p.description.startswith('http') else None)
        if source_url:
            parsed = urlparse(source_url)
            domain = parsed.netloc.replace("www.", "")
        else:
            domain = "Image upload"
            
        if domain not in sellers:
            sellers[domain] = {
                "seller_domain": domain,
                "total_products": 0,
                "non_compliant_count": 0,
                "total_score": 0,
                "violation_counts": {},
                "products": []
            }
            
        sellers[domain]["total_products"] += 1
        sellers[domain]["total_score"] += comp.score
        
        if comp.risk_level != "Safe":
            sellers[domain]["non_compliant_count"] += 1
            
            viols = db.query(models.Violation).filter(models.Violation.product_id == p.id).all()
            for v in [v for v in viols if v.rule != "AI Explanation"]:
                sellers[domain]["violation_counts"][v.rule] = sellers[domain]["violation_counts"].get(v.rule, 0) + 1
                
        sellers[domain]["products"].append({
            "id": p.id,
            "product_name": p.name,
            "compliance_score": comp.score,
            "risk_level": comp.risk_level
        })
        
    result = []
    for domain, data in sellers.items():
        if data["non_compliant_count"] >= 2:
            avg_score = data["total_score"] / data["total_products"]
            most_common = "None"
            if data["violation_counts"]:
                most_common = max(data["violation_counts"].items(), key=lambda x: x[1])[0]
                
            result.append({
                "seller_domain": domain,
                "total_products": data["total_products"],
                "non_compliant_count": data["non_compliant_count"],
                "avg_score": avg_score,
                "most_common_violation": most_common,
                "products": data["products"]
            })
            
    # Sort by non_compliant_count DESC
    result.sort(key=lambda x: x["non_compliant_count"], reverse=True)
    
    return result
