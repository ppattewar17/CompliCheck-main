import base64
import os
import json
from groq import Groq
import re

# It expects GROQ_API_KEY environment variable.
# We initialize inside functions or just expect it to be set.
client = None

def get_client():
    global client
    if client is None:
        client = Groq(api_key=os.getenv("GROQ_API_KEY"))
    return client

def extract_product_data_from_image(image_bytes: bytes) -> dict:
    c = get_client()
    base64_image = base64.b64encode(image_bytes).decode('utf-8')
    prompt = """Analyze this product image label. Extract the following fields as a JSON object:
    - product_name (string or null, the brand and title of the product)
    - category (string: e.g. "Food", "Beverages", "Cosmetics", "Medicines", "Electronics", "Household", or "Other")
    - mrp (string or null, only use numbers/decimals)
    - net_quantity (string or null)
    - manufacturer (string or null)
    - expiry_date (string or null)
    - fssai_license (string or null)
    - ingredients_list (string or null)
    - bis_certification (string or null)
    - warnings_or_instructions (string or null)
    - deceptive_patterns (array of objects with 'pattern' and 'description' keys). Return [] if none. CRITICAL: Do not hallucinative values. If missing, return null.

    Return strict JSON."""
    
    response = c.chat.completions.create(
        model="meta-llama/llama-4-scout-17b-16e-instruct",  
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{base64_image}",
                        },
                    },
                ],
            }
        ],
        temperature=0.0,
        response_format={"type": "json_object"}
    )
    
    result = response.choices[0].message.content
    try:
        return json.loads(result)
    except:
        return {}

def fallback_extract_missing_fields(text: str, extracted: dict) -> dict:
    if not text:
        return extracted
    
    # MRP fallback
    if not extracted.get("mrp") or str(extracted.get("mrp")).strip().lower() in ["null", "none", ""]:
        m = re.search(r'M\.?R\.?P\.?[\s:-]*(?:Rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)', text, re.IGNORECASE)
        if m:
            extracted["mrp"] = m.group(1)
            
    # FSSAI fallback
    if not extracted.get("fssai_license") or str(extracted.get("fssai_license")).strip().lower() in ["null", "none", ""]:
        # FSSAI is generally a 14-digit number starting with 1 or 2
        m = re.search(r'\b[1-2][0-9]{13}\b', text)
        if m:
            extracted["fssai_license"] = m.group(0)
            
    # Net quantity fallback
    if not extracted.get("net_quantity") or str(extracted.get("net_quantity")).strip().lower() in ["null", "none", "", "1"]:
        m = re.search(r'(?:Net\s*(?:Quantity|Qty|Weight|Wt|Vol|Volume)?|Weight)[\s:-]*(\d+(?:\.\d+)?\s*(?:g|kg|ml|l|oz|lb))', text, re.IGNORECASE)
        if m:
            extracted["net_quantity"] = m.group(1)
            
    return extracted

def extract_product_data_from_images_and_text(image_urls: list, text: str) -> dict:
    from curl_cffi import requests
    c = get_client()
    prompt = f"""Analyze the packaging images and product text combined. Extract strictly as JSON:
    - product_name (string or null)
    - category (string: MUST BE EXACTLY "Food", "Beverages", "Cosmetics", "Medicines", "Electronics", "Household", or "Other")
    - mrp (string or null)
    - net_quantity (string or null)
    - manufacturer (string or null)
    - expiry_date (string or null)
    - country_of_origin (string or null)
    - fssai_license (string or null)
    - ingredients_list (string or null)
    - bis_certification (string or null)
    - warnings_or_instructions (string or null)
    - deceptive_patterns (array of objects with 'pattern' and 'description' keys). Return [] if none.
    
    Context: {text}
    Return strict JSON."""

    content_array = [{"type": "text", "text": prompt}]
    
    # Download top 5 images safely
    for url in image_urls[:5]:
        try:
            resp = requests.get(url, impersonate="chrome", timeout=10)
            if resp.status_code == 200:
                b64 = base64.b64encode(resp.content).decode('utf-8')
                content_array.append({
                    "type": "image_url",
                    "image_url": {"url": f"data:image/jpeg;base64,{b64}"}
                })
        except Exception:
            pass
            
    response = c.chat.completions.create(
        model="meta-llama/llama-4-scout-17b-16e-instruct", 
        messages=[{"role": "user", "content": content_array}],
        temperature=0.0,
        response_format={"type": "json_object"}
    )
    result = response.choices[0].message.content
    try:
        return fallback_extract_missing_fields(text, json.loads(result))
    except:
        return {}

def extract_product_data_from_text(text: str) -> dict:
    c = get_client()
    prompt = f"""Extract the following fields from the product description as a JSON object:
    - category (string: e.g. "Food", "Beverages", "Cosmetics", "Medicines", "Electronics", "Household", or "Other")
    - mrp (string, or null)
    - net_quantity (string, or null)
    - manufacturer (string or null)
    - expiry_date (string, or null)
    - fssai_license (string or null)
    - ingredients_list (string or null)
    - bis_certification (string or null)
    - warnings_or_instructions (string or null)
    - deceptive_patterns (array of objects with 'pattern' and 'description' keys). Check claimed vs actual values. CRITICAL RULE: If a marketing claim (e.g. 'Gluten-Free' or explicit discounts) is verified as TRUE by the text, DO NOT flag it as deceptive! Only flag it if it's contradictory to other data (e.g., claims 50% off but math shows 30%), or uses misleading hidden terms like '*conditions apply' that hide true costs. Return empty array [] if none found.
    Description: {text}
    Return strictly JSON, no markdown formatting."""
    
    response = c.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.0,
        response_format={"type": "json_object"}
    )
    
    result = response.choices[0].message.content
    try:
        return fallback_extract_missing_fields(text, json.loads(result))
    except:
        return {}

def generate_compliance_feedback(fields: dict, violations: list) -> dict:
    if not violations:
        return {"explanation": "This product complies with all checking rules.", "solutions": {}}
        
    c = get_client()
    prompt = f"""Explain why this product violates compliance rules and provide a solution for each violation.
    You must base your explanation ONLY on the explicit Violations provided below. Do not guess or invent missing fields.
    Fields found: {fields}
    Violations reported by system: {violations}
    
    You must return a proper JSON object with exactly two keys:
    1. "explanation": A clear professional explanation under 3 sentences for the main issues.
    2. "solutions": A dictionary mapping EACH violation's "rule" name exactly to a string containing a clear 1-2 sentence solution/remediation action the seller should take.

    Return strictly JSON without markdown blocking."""
    
    response = c.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
        response_format={"type": "json_object"}
    )
    result = response.choices[0].message.content
    try:
        return json.loads(result)
    except:
        return {"explanation": "Analysis encountered an error.", "solutions": {}}
