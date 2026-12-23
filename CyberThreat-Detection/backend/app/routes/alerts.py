from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Alert, AlertNote, AuditLog, User
from ..schemas import AlertOut, AlertStatusUpdate, AlertNoteCreate, AlertNoteOut
from ..auth import get_optional_user

router = APIRouter(prefix="/alerts", tags=["Alerts Management"])

@router.get("", response_model=List[AlertOut])
def get_alerts(
    severity: Optional[str] = Query(None, description="Filter by severity (HIGH, MEDIUM, LOW)"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status (OPEN, INVESTIGATING, RESOLVED)"),
    threat_type: Optional[str] = Query(None, description="Filter by threat type"),
    ip_address: Optional[str] = Query(None, description="Filter by IP address"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Retrieve security alerts with filtering and pagination."""
    query = db.query(Alert)

    if severity:
        query = query.filter(Alert.severity == severity.upper())
    if status_filter:
        query = query.filter(Alert.status == status_filter.upper())
    if threat_type:
        query = query.filter(Alert.threat_type == threat_type.upper())
    if ip_address:
        query = query.filter(Alert.ip_address.ilike(f"%{ip_address.strip()}%"))

    alerts = query.order_by(Alert.created_at.desc()).offset(offset).limit(limit).all()
    return alerts

@router.get("/{alert_id}", response_model=AlertOut)
def get_alert_by_id(alert_id: int, db: Session = Depends(get_db)):
    """Retrieve complete alert details including investigation notes."""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    return alert

@router.patch("/{alert_id}/status", response_model=AlertOut)
def update_alert_status(
    alert_id: int,
    payload: AlertStatusUpdate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """Update alert lifecycle status (OPEN, INVESTIGATING, RESOLVED)."""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

    old_status = alert.status
    alert.status = payload.status.upper()
    db.commit()
    db.refresh(alert)

    # Log audit
    user_id = current_user.id if current_user else None
    audit = AuditLog(
        user_id=user_id,
        action=f"Changed alert #{alert.id} ({alert.threat_type}) status from {old_status} to {alert.status}"
    )
    db.add(audit)
    db.commit()

    return alert

@router.post("/{alert_id}/notes", response_model=AlertNoteOut, status_code=status.HTTP_201_CREATED)
def add_alert_note(
    alert_id: int,
    note_data: AlertNoteCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """Add SOC analyst investigation note to an alert."""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

    author_name = current_user.name if current_user else "Security Analyst"
    user_id = current_user.id if current_user else None

    note_obj = AlertNote(
        alert_id=alert.id,
        user_id=user_id,
        note=note_data.note
    )
    db.add(note_obj)

    # If alert was OPEN, automatically update to INVESTIGATING
    if alert.status == "OPEN":
        alert.status = "INVESTIGATING"

    # Log audit
    audit = AuditLog(
        user_id=user_id,
        action=f"Added investigation note to alert #{alert.id} ({author_name})"
    )
    db.add(audit)

    db.commit()
    db.refresh(note_obj)

    # Attach author name for response model
    note_obj.author_name = author_name
    return note_obj
