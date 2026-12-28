from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload
from ..database import get_db, engine
from ..services.threat_detector import ThreatDetector
from ..models import SecurityLog, Alert, User, AuditLog, DetectionConfig, BlockedIP
from ..schemas import AuditLogOut
from ..auth import get_optional_user

router = APIRouter(prefix="/settings", tags=["System Settings"])


class DetectionConfigUpdate(BaseModel):
    brute_force_threshold: int = Field(ge=2, le=50, default=5)
    brute_force_window_minutes: int = Field(ge=1, le=60, default=5)
    credential_stuffing_users: int = Field(ge=2, le=20, default=3)
    credential_stuffing_window_minutes: int = Field(ge=1, le=60, default=10)
    high_rate_threshold: int = Field(ge=5, le=500, default=15)
    high_rate_window_seconds: int = Field(ge=10, le=600, default=60)


def _get_or_create_config(db: Session) -> DetectionConfig:
    cfg = db.query(DetectionConfig).order_by(DetectionConfig.id.asc()).first()
    if not cfg:
        cfg = DetectionConfig(
            brute_force_threshold=ThreatDetector.BRUTE_FORCE_THRESHOLD,
            brute_force_window_minutes=ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES,
            credential_stuffing_users=ThreatDetector.CREDENTIAL_STUFFING_USERS,
            credential_stuffing_window_minutes=ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES,
            high_rate_threshold=ThreatDetector.HIGH_RATE_THRESHOLD,
            high_rate_window_seconds=ThreatDetector.HIGH_RATE_WINDOW_SECONDS,
        )
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


@router.get("/config")
def get_config(db: Session = Depends(get_db)):
    """Retrieve persisted detection thresholds and system configuration."""
    cfg = _get_or_create_config(db)
    ThreatDetector.apply_config(cfg)

    db_type = "PostgreSQL" if "postgresql" in str(engine.url) else "SQLite (Local Dev Mode)"
    return {
        "engine_status": "ONLINE",
        "database_type": db_type,
        "database_url_target": str(engine.url).split("@")[-1] if "@" in str(engine.url) else "sqlite",
        "persisted": True,
        "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
        "thresholds": {
            "brute_force_threshold": cfg.brute_force_threshold,
            "brute_force_window_minutes": cfg.brute_force_window_minutes,
            "credential_stuffing_users": cfg.credential_stuffing_users,
            "credential_stuffing_window_minutes": cfg.credential_stuffing_window_minutes,
            "high_rate_threshold": cfg.high_rate_threshold,
            "high_rate_window_seconds": cfg.high_rate_window_seconds,
        },
    }


@router.post("/config")
def update_config(
    payload: DetectionConfigUpdate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Persist detection engine threshold and window parameters to database."""
    cfg = _get_or_create_config(db)
    cfg.brute_force_threshold = payload.brute_force_threshold
    cfg.brute_force_window_minutes = payload.brute_force_window_minutes
    cfg.credential_stuffing_users = payload.credential_stuffing_users
    cfg.credential_stuffing_window_minutes = payload.credential_stuffing_window_minutes
    cfg.high_rate_threshold = payload.high_rate_threshold
    cfg.high_rate_window_seconds = payload.high_rate_window_seconds

    user_id = current_user.id if current_user else None
    db.add(
        AuditLog(
            user_id=user_id,
            action=(
                f"Updated detection config: BF>={cfg.brute_force_threshold}/{cfg.brute_force_window_minutes}m, "
                f"CS>={cfg.credential_stuffing_users}/{cfg.credential_stuffing_window_minutes}m, "
                f"HR>{cfg.high_rate_threshold}/{cfg.high_rate_window_seconds}s"
            ),
        )
    )
    db.commit()
    db.refresh(cfg)

    ThreatDetector.apply_config(cfg)

    return {
        "message": "Detection thresholds persisted and activated successfully",
        "persisted": True,
        "thresholds": {
            "brute_force_threshold": cfg.brute_force_threshold,
            "brute_force_window_minutes": cfg.brute_force_window_minutes,
            "credential_stuffing_users": cfg.credential_stuffing_users,
            "credential_stuffing_window_minutes": cfg.credential_stuffing_window_minutes,
            "high_rate_threshold": cfg.high_rate_threshold,
            "high_rate_window_seconds": cfg.high_rate_window_seconds,
        },
    }


@router.get("/status")
def get_system_status(db: Session = Depends(get_db)):
    """Check connectivity and operational readiness of database and services."""
    try:
        total_logs = db.query(SecurityLog).count()
        total_alerts = db.query(Alert).count()
        total_users = db.query(User).count()
        total_blocked = db.query(BlockedIP).count()
        total_audits = db.query(AuditLog).count()
        db_connected = True
    except Exception:
        total_logs = 0
        total_alerts = 0
        total_users = 0
        total_blocked = 0
        total_audits = 0
        db_connected = False

    return {
        "api_status": "OPERATIONAL",
        "database_connected": db_connected,
        "database_dialect": engine.dialect.name,
        "metrics": {
            "total_logs": total_logs,
            "total_alerts": total_alerts,
            "total_users": total_users,
            "total_blocked_ips": total_blocked,
            "total_audit_events": total_audits,
        },
    }


@router.get("/audit", response_model=List[AuditLogOut])
def get_audit_logs(
    search: Optional[str] = Query(None, description="Search audit action text"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """Retrieve SOC audit trail events ordered newest first."""
    query = db.query(AuditLog).options(joinedload(AuditLog.user))
    if search and search.strip():
        query = query.filter(AuditLog.action.ilike(f"%{search.strip()}%"))

    rows = query.order_by(AuditLog.created_at.desc()).offset(offset).limit(limit).all()
    results = []
    for row in rows:
        results.append(
            AuditLogOut(
                id=row.id,
                user_id=row.user_id,
                actor_name=row.user.name if row.user else "System",
                actor_email=row.user.email if row.user else None,
                action=row.action,
                created_at=row.created_at,
            )
        )
    return results
