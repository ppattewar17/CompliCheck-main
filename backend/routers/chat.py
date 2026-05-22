import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models
from ..services.llm import get_client

router = APIRouter(
    prefix="/chat",
    tags=["Chat"]
)

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str = Field(..., max_length=500)
    history: List[ChatMessage] = []

SYSTEM_PROMPT_TEMPLATE = """You are a compliance expert assistant for CompliCheck, an Indian product regulatory compliance platform.

You have been given the full compliance scan data for a specific product. Answer the user's questions about THIS product only.
Be concise, practical, and cite specific Indian laws when relevant.

PRODUCT SCAN DATA:
- Product name: {product_name}
- Category: {category}
- Compliance score: {compliance_score}/100
- Risk level: {risk_level}
- Status: {status}
- Source: {source}

EXTRACTED FIELDS:
{extracted_fields}

VIOLATIONS FOUND ({violation_count}):
{violations_text}

AI REMEDIATION:
{explanation}
{solutions_text}

RULES FOR YOUR RESPONSES:
- Only answer questions about this specific product's compliance.
- If asked about something not in the scan data, say so clearly.
- Never invent field values not present in the data above.
- Keep answers under 150 words unless a detailed explanation is needed.
- When citing laws, use short form:
    Legal Metrology Rules 2011, FSSA 2006, CPA 2019, BIS Act 2016
- If no violations exist, tell the user the product is compliant and explain what that means.
- If asked "is this safe to sell?", give a direct yes/no then explain.
- If asked how to fix something, give the exact step from solutions above if available, otherwise give a practical generic fix.
"""

@router.post("/{product_id}")
async def chat_with_product(product_id: int, req: ChatRequest, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    extracted = db.query(models.ExtractedFields).filter(models.ExtractedFields.product_id == product_id).first()
    comp = db.query(models.Compliance).filter(models.Compliance.product_id == product_id).first()
    violations = db.query(models.Violation).filter(models.Violation.product_id == product_id).all()

    # Format fields
    extracted_text = ""
    if extracted:
        extracted_dict = {c.name: getattr(extracted, c.name) for c in extracted.__table__.columns if c.name not in ['id', 'product_id']}
        extracted_text = "\n".join([f"{k}: {v}" for k, v in extracted_dict.items() if v is not None and str(v).strip() != ""])

    # Format violations
    standard_violations = [v for v in violations if v.rule != "AI Explanation"]
    ai_explanation = next((v for v in violations if v.rule == "AI Explanation"), None)
    
    violation_count = len(standard_violations)
    violations_text = "\n".join([f"- {v.rule}: {v.description} (Severity: {comp.risk_level if comp else 'Unknown'})" for v in standard_violations])
    
    explanation = ai_explanation.description if ai_explanation else "No AI explanation available."
    solutions_text = "\n".join([f"- {v.rule}: {v.solution}" for v in standard_violations if v.solution])

    source = product.image_url or (product.description if product.description and product.description.startswith("http") else "Uploaded image")

    sys_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        product_name=product.name or "Unknown",
        category=product.category or "Unknown",
        compliance_score=comp.score if comp else 0,
        risk_level=comp.risk_level if comp else "Unknown",
        status=comp.status if comp else "Unknown",
        source=source,
        extracted_fields=extracted_text or "None",
        violation_count=violation_count,
        violations_text=violations_text or "None",
        explanation=explanation,
        solutions_text=solutions_text or "None"
    )

    # Build messages
    messages = [{"role": "system", "content": sys_prompt}]
    
    # Take last 6 history messages
    for msg in req.history[-6:]:
        messages.append({"role": msg.role, "content": msg.content})
        
    messages.append({"role": "user", "content": req.message})

    async def generate():
        try:
            client = get_client()
            stream = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=messages,
                stream=True,
                max_tokens=300,
                temperature=0.3
            )
            for chunk in stream:
                if chunk.choices and chunk.choices[0].delta.content:
                    token = chunk.choices[0].delta.content
                    # Provide token as raw string without json.dumps if we handle it directly,
                    # but using json.dumps ensures newlines don't break SSE framing.
                    # Frontend will JSON.parse the token to handle newlines correctly.
                    yield f"data: {json.dumps(token)}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            print(f"Chat error: {e}")
            yield f"data: {json.dumps('Sorry, I encountered an error. Please try again.')}\n\n"
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        generate(), 
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive"
        }
    )
