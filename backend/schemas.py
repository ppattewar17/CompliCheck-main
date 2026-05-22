from pydantic import BaseModel, ConfigDict
from typing import List, Optional
from datetime import datetime

class ProductBase(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    image_url: Optional[str] = None
    description: Optional[str] = None

class ProductCreate(ProductBase):
    pass

class ExtractedFieldsBase(BaseModel):
    mrp: Optional[str] = None
    net_quantity: Optional[str] = None
    manufacturer: Optional[str] = None
    expiry_date: Optional[str] = None
    country_of_origin: Optional[str] = None
    fssai_license: Optional[str] = None
    ingredients_list: Optional[str] = None
    bis_certification: Optional[str] = None
    warnings_or_instructions: Optional[str] = None

class ExtractedFieldsModel(ExtractedFieldsBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class ComplianceBase(BaseModel):
    score: float
    risk_level: str
    status: str

class ComplianceModel(ComplianceBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class ViolationBase(BaseModel):
    rule: str
    description: str
    solution: Optional[str] = None

class ViolationModel(ViolationBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class ProductModel(ProductBase):
    id: int
    created_at: datetime
    extracted_fields: Optional[ExtractedFieldsModel] = None
    compliance: Optional[ComplianceModel] = None
    violations: List[ViolationModel] = []
    
    model_config = ConfigDict(from_attributes=True)
