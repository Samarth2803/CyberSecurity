from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import SecurityLog, LogFile, AuditLog, User
from ..schemas import SecurityLogOut, LogFileOut
from ..services.log_parser import LogParser, LogParsingError
from ..services.threat_detector import ThreatDetector
from ..services.live_stream import event_hub, serialize_alert
from ..auth import get_optional_user

router = APIRouter(prefix="/logs", tags=["Security Logs"])

@router.post("/upload")
async def upload_log_file(
    file: UploadFile = File(...),
    auto_detect: bool = Query(True, description="Automatically trigger threat detection after saving logs"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """
    Upload and parse security log files (CSV, TXT, LOG).
    Saves valid events into database and runs threat detection.
    """
    contents = await file.read()
    filename = file.filename or "unknown.log"

    try:
        valid_records, invalid_count, parse_errors = LogParser.parse_file(filename, contents)
    except LogParsingError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An unexpected error occurred while parsing the file: {str(e)}"
        )

    if not valid_records and invalid_count > 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"No valid records could be parsed from {filename}. Errors: {parse_errors[:3]}"
        )

    # Create LogFile entry
    log_file_entry = LogFile(
        filename=filename,
        total_events=len(valid_records),
        invalid_events=invalid_count
    )
    db.add(log_file_entry)
    db.commit()
    db.refresh(log_file_entry)

    # Bulk insert valid security events
    db_records = [
        SecurityLog(
            file_id=log_file_entry.id,
            timestamp=rec["timestamp"],
            ip_address=rec["ip_address"],
            username=rec["username"],
            event_type=rec["event_type"],
            status=rec["status"]
        )
        for rec in valid_records
    ]

    db.add_all(db_records)
    db.commit()

    # Log audit event
    user_id = current_user.id if current_user else None
    audit = AuditLog(
        user_id=user_id,
        action=f"Uploaded log file '{filename}' with {len(valid_records)} valid records, {invalid_count} invalid"
    )
    db.add(audit)
    db.commit()

    # Run threat detection if enabled
    detection_summary = {"new_alerts": 0, "duplicate_alerts": 0}
    if auto_detect:
        new_alerts, scanned, dupes = ThreatDetector.detect_threats(db, file_id=log_file_entry.id)
        detection_summary["new_alerts"] = len(new_alerts)
        detection_summary["duplicate_alerts"] = dupes
        for a in new_alerts:
            event_hub.publish("alert", serialize_alert(a))

    return {
        "message": f"Successfully processed '{filename}'",
        "file_id": log_file_entry.id,
        "filename": filename,
        "total_valid_records": len(valid_records),
        "total_invalid_records": invalid_count,
        "parsing_errors": parse_errors[:5],
        "detection_summary": detection_summary
    }

@router.get("", response_model=List[SecurityLogOut])
def get_security_logs(
    ip_address: Optional[str] = Query(None, description="Filter by IP address"),
    username: Optional[str] = Query(None, description="Filter by username"),
    event_type: Optional[str] = Query(None, description="Filter by event type"),
    status: Optional[str] = Query(None, description="Filter by status (SUCCESS / FAILED)"),
    file_id: Optional[int] = Query(None, description="Filter by uploaded file ID"),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Retrieve security events with filtering and pagination."""
    query = db.query(SecurityLog)

    if ip_address:
        query = query.filter(SecurityLog.ip_address.ilike(f"%{ip_address.strip()}%"))
    if username:
        query = query.filter(SecurityLog.username.ilike(f"%{username.strip()}%"))
    if event_type:
        query = query.filter(SecurityLog.event_type == event_type.upper())
    if status:
        query = query.filter(SecurityLog.status == status.upper())
    if file_id:
        query = query.filter(SecurityLog.file_id == file_id)

    logs = query.order_by(SecurityLog.timestamp.desc()).offset(offset).limit(limit).all()
    return logs

@router.get("/files/list", response_model=List[LogFileOut])
def get_log_files(db: Session = Depends(get_db)):
    """List uploaded log files."""
    return db.query(LogFile).order_by(LogFile.uploaded_at.desc()).all()

@router.delete("/files/{file_id}")
def delete_log_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """Delete an uploaded log file and cascade-remove its indexed security events."""
    log_file = db.query(LogFile).filter(LogFile.id == file_id).first()
    if not log_file:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log file not found")

    filename = log_file.filename
    event_count = log_file.total_events
    db.delete(log_file)
    db.add(AuditLog(
        user_id=current_user.id if current_user else None,
        action=f"Deleted log file '{filename}' (#{file_id}, {event_count} events cascaded)"
    ))
    db.commit()
    return {"message": f"Deleted '{filename}' and cascaded {event_count} event(s).", "file_id": file_id}

@router.get("/{log_id}", response_model=SecurityLogOut)
def get_security_log_by_id(log_id: int, db: Session = Depends(get_db)):
    """Retrieve details for a single security log event."""
    log = db.query(SecurityLog).filter(SecurityLog.id == log_id).first()
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log entry not found")
    return log
