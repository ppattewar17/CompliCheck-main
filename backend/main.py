from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
load_dotenv()
from . import models
from .database import engine
from .routers import analyze, products, bulk, report
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="CompliCheck API")

# Setup CORS for frontend to communicate
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Welcome to CompliCheck API"}

app.include_router(analyze.router)
app.include_router(products.router)
app.include_router(bulk.router)
app.include_router(report.router)

from .routers import regulator
app.include_router(regulator.router)

from .database import SessionLocal
import hashlib

@app.on_event("startup")
def seed_regulator():
    db = SessionLocal()
    try:
        existing = db.query(models.RegulatorSession).filter(models.RegulatorSession.username == "regulator").first()
        if not existing:
            pwd_hash = hashlib.sha256("fssai2024".encode()).hexdigest()
            reg = models.RegulatorSession(username="regulator", password_hash=pwd_hash, role="regulator")
            db.add(reg)
            db.commit()
    finally:
        db.close()

from .routers import chat
app.include_router(chat.router)
