import io
import csv
from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..database import get_db
from ..models import Alert, SecurityLog

router = APIRouter(prefix="/reports", tags=["Reports & Exports"])

@router.get("/alerts")
def get_alerts_report(
    export_format: Optional[str] = Query("json", alias="format", description="Export format: 'json' or 'csv'"),
    severity: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db)
):
    """Retrieve alerts report or export as downloadable CSV."""
    query = db.query(Alert)
    if severity:
        query = query.filter(Alert.severity == severity.upper())
    if status_filter:
        query = query.filter(Alert.status == status_filter.upper())

    alerts = query.order_by(Alert.created_at.desc()).all()

    if export_format.lower() == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Alert ID", "Source IP", "Target Username", "Threat Type",
            "Severity", "Failed Attempts", "Status", "Timestamp", "Description"
        ])
        for a in alerts:
            writer.writerow([
                a.id,
                a.ip_address,
                a.username or "N/A",
                a.threat_type,
                a.severity,
                a.failed_attempts,
                a.status,
                a.created_at.strftime("%Y-%m-%d %H:%M:%S"),
                a.description
            ])
        output.seek(0)
        return StreamingResponse(
            io.BytesIO(output.getvalue().encode("utf-8")),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=security_alerts_report.csv"}
        )

    # JSON report
    total_count = len(alerts)
    by_severity = {}
    by_status = {}
    for a in alerts:
        by_severity[a.severity] = by_severity.get(a.severity, 0) + 1
        by_status[a.status] = by_status.get(a.status, 0) + 1

    return {
        "report_title": "Security Alerts Summary Report",
        "total_alerts": total_count,
        "breakdown_by_severity": by_severity,
        "breakdown_by_status": by_status,
        "alerts": [
            {
                "id": a.id,
                "ip_address": a.ip_address,
                "username": a.username,
                "threat_type": a.threat_type,
                "severity": a.severity,
                "failed_attempts": a.failed_attempts,
                "status": a.status,
                "created_at": a.created_at.isoformat(),
                "description": a.description
            }
            for a in alerts
        ]
    }

@router.get("/events")
def get_events_report(
    export_format: Optional[str] = Query("json", alias="format", description="Export format: 'json' or 'csv'"),
    ip_address: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    limit: int = Query(1000, le=5000),
    db: Session = Depends(get_db)
):
    """Retrieve security events report or export as downloadable CSV."""
    query = db.query(SecurityLog)
    if ip_address:
        query = query.filter(SecurityLog.ip_address.ilike(f"%{ip_address.strip()}%"))
    if status_filter:
        query = query.filter(SecurityLog.status == status_filter.upper())

    events = query.order_by(SecurityLog.timestamp.desc()).limit(limit).all()

    if export_format.lower() == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Event ID", "Timestamp", "Source IP", "Username", "Event Type", "Status"])
        for e in events:
            writer.writerow([
                e.id,
                e.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                e.ip_address,
                e.username,
                e.event_type,
                e.status
            ])
        output.seek(0)
        return StreamingResponse(
            io.BytesIO(output.getvalue().encode("utf-8")),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=security_events_report.csv"}
        )

    # JSON report
    total_events = len(events)
    status_counts = {"SUCCESS": 0, "FAILED": 0}
    for e in events:
        status_counts[e.status] = status_counts.get(e.status, 0) + 1

    return {
        "report_title": "Security Events Summary Report",
        "total_events_exported": total_events,
        "status_distribution": status_counts,
        "events": [
            {
                "id": e.id,
                "timestamp": e.timestamp.isoformat(),
                "ip_address": e.ip_address,
                "username": e.username,
                "event_type": e.event_type,
                "status": e.status
            }
            for e in events[:200]
        ]
    }
