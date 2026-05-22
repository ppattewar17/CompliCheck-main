from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    category = Column(String)
    image_url = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    extracted_fields = relationship("ExtractedFields", back_populates="product", uselist=False)
    compliance = relationship("Compliance", back_populates="product", uselist=False)
    violations = relationship("Violation", back_populates="product")

class ExtractedFields(Base):
    __tablename__ = "extracted_fields"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    mrp = Column(String, nullable=True)
    net_quantity = Column(String, nullable=True)
    manufacturer = Column(String, nullable=True)
    expiry_date = Column(String, nullable=True)
    country_of_origin = Column(String, nullable=True)
    fssai_license = Column(String, nullable=True)
    ingredients_list = Column(String, nullable=True)
    bis_certification = Column(String, nullable=True)
    warnings_or_instructions = Column(String, nullable=True)

    product = relationship("Product", back_populates="extracted_fields")

class Compliance(Base):
    __tablename__ = "compliance"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    score = Column(Float)
    risk_level = Column(String) # Safe, Medium Risk, High Risk
    status = Column(String) # Pass, Fail

    product = relationship("Product", back_populates="compliance")

class Violation(Base):
    __tablename__ = "violations"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    rule = Column(String)
    description = Column(Text)
    solution = Column(Text, nullable=True)

    product = relationship("Product", back_populates="violations")

class BulkJob(Base):
    __tablename__ = "bulk_jobs"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String)
    total_products = Column(Integer, default=0)
    processed_products = Column(Integer, default=0)
    status = Column(String, default="pending") # pending, processing, completed, failed
    created_at = Column(DateTime, default=datetime.utcnow)

    products = relationship("BulkJobProduct", back_populates="job")

class BulkJobProduct(Base):
    __tablename__ = "bulk_job_products"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("bulk_jobs.id"))
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    product_name = Column(String) # Store name here initially from CSV
    url_or_image_path = Column(String) # Store URL or path from CSV
    status = Column(String, default="pending") # pending, success, failed
    error_message = Column(Text, nullable=True)

    job = relationship("BulkJob", back_populates="products")
    product = relationship("Product")

class RegulatorSession(Base):
    __tablename__ = "regulator_sessions"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    password_hash = Column(String)
    role = Column(String, default="regulator")
    created_at = Column(DateTime, default=datetime.utcnow)

class FlaggedProduct(Base):
    __tablename__ = "flagged_products"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    reason = Column(Text)
    flagged_at = Column(DateTime, default=datetime.utcnow)
    flagged_by = Column(String)
