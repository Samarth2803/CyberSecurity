from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field

# ----------------- Auth Schemas -----------------
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: Optional[str] = "analyst"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut

class TokenData(BaseModel):
    email: Optional[str] = None
    user_id: Optional[int] = None


# ----------------- Log File Schemas -----------------
class LogFileOut(BaseModel):
    id: int
    filename: str
    total_events: int
    invalid_events: int
    uploaded_at: datetime

    class Config:
        from_attributes = True


# ----------------- Security Log Schemas -----------------
class SecurityLogCreate(BaseModel):
    timestamp: datetime
    ip_address: str
    username: str
    event_type: str = "LOGIN"
    status: str = "FAILED"

class SecurityLogOut(BaseModel):
    id: int
    file_id: Optional[int] = None
    timestamp: datetime
    ip_address: str
    username: str
    event_type: str
    status: str

    class Config:
        from_attributes = True


# ----------------- Alert Schemas -----------------
class AlertNoteCreate(BaseModel):
    note: str = Field(..., min_length=1)

class AlertNoteOut(BaseModel):
    id: int
    alert_id: int
    user_id: Optional[int] = None
    author_name: Optional[str] = "Security Analyst"
    note: str
    created_at: datetime

    class Config:
        from_attributes = True

class AlertOut(BaseModel):
    id: int
    file_id: Optional[int] = None
    ip_address: str
    username: Optional[str] = None
    threat_type: str
    severity: str
    failed_attempts: int
    description: str
    status: str
    created_at: datetime
    notes: List[AlertNoteOut] = []

    class Config:
        from_attributes = True

class AlertStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(OPEN|INVESTIGATING|RESOLVED)$")


class BulkAlertStatusUpdate(BaseModel):
    alert_ids: List[int] = Field(..., min_length=1)
    status: str = Field(..., pattern="^(OPEN|INVESTIGATING|RESOLVED)$")


# ----------------- Containment / Blocklist Schemas -----------------
class BlockedIPCreate(BaseModel):
    ip_address: str = Field(..., min_length=3, max_length=45)
    reason: Optional[str] = Field("Quarantined by SOC analyst", max_length=500)


class BlockedIPOut(BaseModel):
    id: int
    ip_address: str
    reason: str
    blocked_by: str
    created_at: datetime

    class Config:
        from_attributes = True


# ----------------- Audit Log Schemas -----------------
class AuditLogOut(BaseModel):
    id: int
    user_id: Optional[int] = None
    actor_name: str = "System"
    actor_email: Optional[str] = None
    action: str
    created_at: datetime

    class Config:
        from_attributes = True


# ----------------- Threat Detection Schemas -----------------
class DetectionRuleResult(BaseModel):
    rule_name: str
    threat_type: str
    severity: str
    ip_address: str
    username: Optional[str] = None
    failed_attempts: int
    description: str
    window_start: Optional[datetime] = None
    window_end: Optional[datetime] = None

class DetectionRunResponse(BaseModel):
    status: str
    total_scanned_events: int
    new_alerts_generated: int
    duplicate_alerts_skipped: int
    alerts: List[AlertOut]


# ----------------- Dashboard Schemas -----------------
class SuspiciousIP(BaseModel):
    ip_address: str
    failed_count: int
    total_count: int
    associated_users: List[str]
    threat_types: List[str]
    risk_score: int = 0
    is_blocked: bool = False

class DashboardSummary(BaseModel):
    total_events: int
    total_failed_logins: int
    total_successful_logins: int
    total_suspicious_ips: int
    total_alerts: int
    high_severity_alerts: int
    medium_severity_alerts: int
    low_severity_alerts: int
    top_suspicious_ips: List[SuspiciousIP]
    recent_alerts: List[AlertOut]

class ActivityDataPoint(BaseModel):
    time_label: str
    failed_logins: int
    successful_logins: int
    total_events: int

class ThreatDistributionItem(BaseModel):
    threat_type: str
    count: int
    severity: str
