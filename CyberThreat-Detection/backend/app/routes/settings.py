from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from ..database import get_db, engine, DATABASE_URL
from ..services.threat_detector import ThreatDetector
from ..models import SecurityLog, Alert, User

router = APIRouter(prefix="/settings", tags=["System Settings"])

class DetectionConfigUpdate(BaseModel):
    brute_force_threshold: int = Field(ge=2, le=50, default=5)
    brute_force_window_minutes: int = Field(ge=1, le=60, default=5)
    credential_stuffing_users: int = Field(ge=2, le=20, default=3)
    credential_stuffing_window_minutes: int = Field(ge=1, le=60, default=10)

@router.get("/config")
def get_config():
    """Retrieve current detection thresholds and system configuration."""
    db_type = "PostgreSQL" if "postgresql" in str(engine.url) else "SQLite (Local Dev Mode)"
    return {
        "engine_status": "ONLINE",
        "database_type": db_type,
        "database_url_target": str(engine.url).split("@")[-1] if "@" in str(engine.url) else "sqlite",
        "thresholds": {
            "brute_force_threshold": ThreatDetector.BRUTE_FORCE_THRESHOLD,
            "brute_force_window_minutes": ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES,
            "credential_stuffing_users": ThreatDetector.CREDENTIAL_STUFFING_USERS,
            "credential_stuffing_window_minutes": ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES,
            "high_rate_threshold": ThreatDetector.HIGH_RATE_THRESHOLD,
            "high_rate_window_seconds": ThreatDetector.HIGH_RATE_WINDOW_SECONDS
        }
    }

@router.post("/config")
def update_config(payload: DetectionConfigUpdate):
    """Update detection engine threshold and window parameters."""
    ThreatDetector.BRUTE_FORCE_THRESHOLD = payload.brute_force_threshold
    ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES = payload.brute_force_window_minutes
    ThreatDetector.CREDENTIAL_STUFFING_USERS = payload.credential_stuffing_users
    ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES = payload.credential_stuffing_window_minutes

    return {
        "message": "Detection thresholds updated successfully",
        "thresholds": {
            "brute_force_threshold": ThreatDetector.BRUTE_FORCE_THRESHOLD,
            "brute_force_window_minutes": ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES,
            "credential_stuffing_users": ThreatDetector.CREDENTIAL_STUFFING_USERS,
            "credential_stuffing_window_minutes": ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES
        }
    }

@router.get("/status")
def get_system_status(db: Session = Depends(get_db)):
    """Check connectivity and operational readiness of database and services."""
    try:
        total_logs = db.query(SecurityLog).count()
        total_alerts = db.query(Alert).count()
        total_users = db.query(User).count()
        db_connected = True
    except Exception:
        total_logs = 0
        total_alerts = 0
        total_users = 0
        db_connected = False

    return {
        "api_status": "OPERATIONAL",
        "database_connected": db_connected,
        "database_dialect": engine.dialect.name,
        "metrics": {
            "total_logs": total_logs,
            "total_alerts": total_alerts,
            "total_users": total_users
        }
    }
