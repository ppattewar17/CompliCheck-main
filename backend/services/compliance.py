def check_compliance(category: str, fields: dict) -> tuple:
    # Returns (score, risk_level, status, violations)
    violations = []
    
    # Generic required fields
    category = fields.get("category", "")
    required = ["mrp", "net_quantity", "manufacturer"]
    
    if "Food" in category or "Beverages" in category:
        required.extend(["expiry_date", "fssai_license", "ingredients_list"])
    elif "Cosmetics" in category:
        required.extend(["ingredients_list"])
    elif "Electronics" in category:
        pass # All electronic-specific fields are strictly optional now
    else:
        # Fall back
        required.append("expiry_date")


    found = 0
    for req in required:
        if fields.get(req):
            found += 1
        else:
            violations.append({"rule": f"Missing {req.replace('_', ' ').title()}", "description": f"The field {req} is required but missing."})
            
    score = (found / len(required)) * 100 if required else 100.0
    
    deceptive_patterns = fields.get("deceptive_patterns", [])
    if deceptive_patterns:
        score = max(0, score - 50)  # Apply heavy penalty for manipulation
    
    if deceptive_patterns:
        risk_level = "High Risk"
        status = "Fail"
    elif score >= 80:
        risk_level = "Safe"
        status = "Pass"
    elif score >= 50:
        risk_level = "Medium Risk"
        status = "Fail"
    else:
        risk_level = "High Risk"
        status = "Fail"
        
    return score, risk_level, status, violations
