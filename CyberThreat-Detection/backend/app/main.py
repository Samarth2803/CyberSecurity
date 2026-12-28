import os
import logging
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .database import Base, get_engine, get_db
from .models import User, DetectionConfig
from .auth import hash_password
from .services.threat_detector import ThreatDetector
from .routes import auth_routes, dashboard, logs, detection, alerts, reports, settings, blocklist

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("cyberthreat")

app = FastAPI(
    title="CyberThreat Detection & Security Log Analyzer API",
    description="Enterprise Security Operations Center (SOC) threat detection, log ingestion, and alert management system.",
    version="1.0.0"
)

# CORS configuration
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "*"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def init_db():
    """Create all database tables and seed default analyst user."""
    try:
        engine = get_engine()
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables initialized successfully.")

        # Seed default SOC analyst user
        from .database import SessionLocal
        if SessionLocal:
            db = SessionLocal()
            try:
                existing = db.query(User).filter(User.email == "analyst@soc.local").first()
                if not existing:
                    demo_user = User(
                        name="SOC Lead Analyst",
                        email="analyst@soc.local",
                        password_hash=hash_password("Analyst@2026"),
                        role="analyst"
                    )
                    db.add(demo_user)
                    db.commit()
                    logger.info("Default SOC analyst user seeded.")

                # Load persisted detection config if present
                persisted_cfg = db.query(DetectionConfig).order_by(DetectionConfig.id.asc()).first()
                if persisted_cfg:
                    ThreatDetector.apply_config(persisted_cfg)
                    logger.info("Loaded persisted detection thresholds from database.")
            finally:
                db.close()
    except Exception as e:
        logger.error(f"Error initializing database: {e}")

# Initialize database on startup
init_db()

# Include Routers
app.include_router(auth_routes.router)
app.include_router(dashboard.router)
app.include_router(logs.router)
app.include_router(detection.router)
app.include_router(alerts.router)
app.include_router(reports.router)
app.include_router(settings.router)
app.include_router(blocklist.router)

@app.get("/", tags=["Health"])
def health_check():
    """System health check and SOC platform info."""
    return {
        "system": "AI-Powered CyberThreat Detection & Security Log Analyzer",
        "status": "OPERATIONAL",
        "version": "1.0.0",
        "docs_url": "/docs",
        "openapi_url": "/openapi.json"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
