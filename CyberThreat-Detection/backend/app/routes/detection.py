from typing import Optional, List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Alert, SecurityLog, AuditLog, User
from ..schemas import DetectionRunResponse, AlertOut
from ..services.threat_detector import ThreatDetector
from ..services.live_stream import event_hub, serialize_alert
from ..auth import get_optional_user

router = APIRouter(prefix="/detection", tags=["Threat Detection"])

@router.post("/run", response_model=DetectionRunResponse)
def run_detection(
    file_id: Optional[int] = Query(None, description="Optional log file ID to target"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """
    Execute SOC threat detection rules against security logs.
    Detects brute force, credential stuffing, repeated failures, and request bursts.
    """
    new_alerts, total_scanned, duplicate_count = ThreatDetector.detect_threats(
        db=db,
        file_id=file_id,
        save_to_db=True
    )
    for a in new_alerts:
        event_hub.publish("alert", serialize_alert(a))

    # Log audit
    user_id = current_user.id if current_user else None
    audit = AuditLog(
        user_id=user_id,
        action=f"Executed threat detection engine. Scanned {total_scanned} events, generated {len(new_alerts)} new alerts."
    )
    db.add(audit)
    db.commit()

    return {
        "status": "success",
        "total_scanned_events": total_scanned,
        "new_alerts_generated": len(new_alerts),
        "duplicate_alerts_skipped": duplicate_count,
        "alerts": new_alerts
    }

@router.get("/results")
def get_detection_overview(db: Session = Depends(get_db)):
    """
    Get overview of configured detection engine rules and active threat metrics.
    """
    total_events = db.query(SecurityLog).count()
    total_alerts = db.query(Alert).count()
    open_alerts = db.query(Alert).filter(Alert.status == "OPEN").count()

    rules = [
        {
            "id": "RULE-001",
            "name": "Brute-Force Login Attack",
            "type": "BRUTE_FORCE",
            "severity": "HIGH",
            "condition": (
                f"{ThreatDetector.BRUTE_FORCE_THRESHOLD} or more failed login attempts from same IP "
                f"within {ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES} minute(s)"
            ),
            "status": "ACTIVE",
            "category": "Authentication Attack"
        },
        {
            "id": "RULE-002",
            "name": "Credential Stuffing / User Enumeration",
            "type": "MULTIPLE_USERNAMES",
            "severity": "MEDIUM",
            "condition": (
                f"{ThreatDetector.CREDENTIAL_STUFFING_USERS} or more distinct usernames attempted from same IP "
                f"within {ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES} minute(s)"
            ),
            "status": "ACTIVE",
            "category": "Credential Abuse"
        },
        {
            "id": "RULE-003",
            "name": "Repeated Failed Logins",
            "type": "REPEATED_FAILURES",
            "severity": "MEDIUM",
            "condition": (
                f"3 to {max(3, ThreatDetector.BRUTE_FORCE_THRESHOLD - 1)} failed login attempts "
                f"from same IP within 10 minutes"
            ),
            "status": "ACTIVE",
            "category": "Anomalous Probing"
        },
        {
            "id": "RULE-004",
            "name": "High Request Rate Anomaly",
            "type": "HIGH_RATE_REQUESTS",
            "severity": "LOW",
            "condition": (
                f"More than {ThreatDetector.HIGH_RATE_THRESHOLD} requests/events from same IP "
                f"within {ThreatDetector.HIGH_RATE_WINDOW_SECONDS} seconds"
            ),
            "status": "ACTIVE",
            "category": "Volumetric Anomaly"
        }
    ]

    return {
        "engine_status": "ONLINE",
        "total_events_in_db": total_events,
        "total_generated_alerts": total_alerts,
        "open_investigations": open_alerts,
        "rules_active": len(rules),
        "rules": rules,
        "thresholds": {
            "brute_force_threshold": ThreatDetector.BRUTE_FORCE_THRESHOLD,
            "brute_force_window_minutes": ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES,
            "credential_stuffing_users": ThreatDetector.CREDENTIAL_STUFFING_USERS,
            "credential_stuffing_window_minutes": ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES,
            "high_rate_threshold": ThreatDetector.HIGH_RATE_THRESHOLD,
            "high_rate_window_seconds": ThreatDetector.HIGH_RATE_WINDOW_SECONDS,
        }
    }
