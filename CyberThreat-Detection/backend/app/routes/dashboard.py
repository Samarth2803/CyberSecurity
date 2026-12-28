from typing import List, Dict
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, case
from ..database import get_db
from ..models import SecurityLog, Alert, BlockedIP
from ..services.threat_detector import ThreatDetector
from ..schemas import DashboardSummary, ActivityDataPoint, ThreatDistributionItem, SuspiciousIP, AlertOut

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db)):
    """Retrieve high-level SOC metrics, counters, and top suspicious IPs."""
    # 1. Total events
    total_events = db.query(SecurityLog).count()
    
    # 2. Total failed logins
    total_failed = db.query(SecurityLog).filter(
        SecurityLog.status == "FAILED",
        SecurityLog.event_type == "LOGIN"
    ).count()

    # 3. Total successful logins
    total_success = db.query(SecurityLog).filter(
        SecurityLog.status == "SUCCESS",
        SecurityLog.event_type == "LOGIN"
    ).count()

    # 4. Total alerts & severity breakdown
    total_alerts = db.query(Alert).count()
    high_alerts = db.query(Alert).filter(Alert.severity == "HIGH").count()
    med_alerts = db.query(Alert).filter(Alert.severity == "MEDIUM").count()
    low_alerts = db.query(Alert).filter(Alert.severity == "LOW").count()

    # 5. Suspicious IP addresses (distinct IPs from alerts or IPs with >= 3 failed attempts)
    alert_ips = db.query(Alert.ip_address).distinct().all()
    failed_ips_query = db.query(
        SecurityLog.ip_address
    ).filter(
        SecurityLog.status == "FAILED"
    ).group_by(
        SecurityLog.ip_address
    ).having(
        func.count(SecurityLog.id) >= 3
    ).all()

    suspicious_ip_set = {ip[0] for ip in alert_ips} | {ip[0] for ip in failed_ips_query}
    total_suspicious_ips = len(suspicious_ip_set)

    # 6. Top suspicious IPs list with details
    top_ips: List[SuspiciousIP] = []
    ip_stats = db.query(
        SecurityLog.ip_address,
        func.count(SecurityLog.id).label("total_count"),
        func.sum(
            case((SecurityLog.status == "FAILED", 1), else_=0)
        ).label("failed_count")
    ).group_by(
        SecurityLog.ip_address
    ).order_by(
        desc("failed_count"),
        desc("total_count")
    ).limit(8).all()

    blocked_set = {b[0] for b in db.query(BlockedIP.ip_address).all()}

    for item in ip_stats:
        ip = item.ip_address
        # Get users targeted by this IP
        users_query = db.query(SecurityLog.username).filter(SecurityLog.ip_address == ip).distinct().limit(5).all()
        users = [u[0] for u in users_query if u[0]]
        distinct_user_count = db.query(SecurityLog.username).filter(SecurityLog.ip_address == ip).distinct().count()
        
        # Get threats & severities associated with this IP
        threats_query = db.query(Alert.threat_type, Alert.severity).filter(Alert.ip_address == ip).all()
        threats = list({t[0] for t in threats_query})
        severities = [t[1] for t in threats_query]
        if not threats and item.failed_count >= 3:
            threats = ["SUSPICIOUS_FAILURES"]

        is_blocked = ip in blocked_set
        risk_score = ThreatDetector.calculate_ip_risk_score(
            failed_count=int(item.failed_count or 0),
            total_count=int(item.total_count or 0),
            distinct_users=distinct_user_count,
            alert_severities=severities,
            is_blocked=is_blocked,
        )

        top_ips.append(
            SuspiciousIP(
                ip_address=ip,
                failed_count=int(item.failed_count or 0),
                total_count=int(item.total_count or 0),
                associated_users=users,
                threat_types=threats,
                risk_score=risk_score,
                is_blocked=is_blocked,
            )
        )

    top_ips.sort(key=lambda x: (x.risk_score, x.failed_count), reverse=True)

    # 7. Recent alerts
    recent_alerts = db.query(Alert).order_by(Alert.created_at.desc()).limit(6).all()

    return DashboardSummary(
        total_events=total_events,
        total_failed_logins=total_failed,
        total_successful_logins=total_success,
        total_suspicious_ips=total_suspicious_ips,
        total_alerts=total_alerts,
        high_severity_alerts=high_alerts,
        medium_severity_alerts=med_alerts,
        low_severity_alerts=low_alerts,
        top_suspicious_ips=top_ips,
        recent_alerts=recent_alerts
    )

@router.get("/activity", response_model=List[ActivityDataPoint])
def get_login_activity(db: Session = Depends(get_db)):
    """Retrieve chronological login activity breakdown for time-series charts."""
    logs = db.query(SecurityLog).order_by(SecurityLog.timestamp.asc()).all()
    if not logs:
        return []

    # Bucket logs by hour (or 10-minute interval if logs span a short window)
    buckets: Dict[str, Dict[str, int]] = {}
    
    # Check span
    span = logs[-1].timestamp - logs[0].timestamp
    # If span is less than 6 hours, format by minute/10-min: HH:MM
    fmt = "%Y-%m-%d %H:%M" if span < timedelta(hours=6) else "%Y-%m-%d %H:00"

    for log in logs:
        bucket_key = log.timestamp.strftime(fmt)
        if bucket_key not in buckets:
            buckets[bucket_key] = {"failed": 0, "success": 0, "total": 0}
        
        buckets[bucket_key]["total"] += 1
        if log.status == "FAILED":
            buckets[bucket_key]["failed"] += 1
        elif log.status == "SUCCESS":
            buckets[bucket_key]["success"] += 1

    activity_points = [
        ActivityDataPoint(
            time_label=label,
            failed_logins=data["failed"],
            successful_logins=data["success"],
            total_events=data["total"]
        )
        for label, data in sorted(buckets.items())
    ]
    # Limit to latest 30 points for chart clarity
    return activity_points[-30:]

@router.get("/threat-distribution", response_model=List[ThreatDistributionItem])
def get_threat_distribution(db: Session = Depends(get_db)):
    """Retrieve breakdown of detected threats for distribution visualization."""
    stats = db.query(
        Alert.threat_type,
        Alert.severity,
        func.count(Alert.id).label("count")
    ).group_by(
        Alert.threat_type,
        Alert.severity
    ).all()

    return [
        ThreatDistributionItem(
            threat_type=s.threat_type,
            severity=s.severity,
            count=s.count
        )
        for s in stats
    ]
