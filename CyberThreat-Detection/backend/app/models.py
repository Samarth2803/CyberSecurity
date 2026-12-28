from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), default="analyst", nullable=False)  # admin, analyst
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    alert_notes = relationship("AlertNote", back_populates="user")
    audit_logs = relationship("AuditLog", back_populates="user")


class LogFile(Base):
    __tablename__ = "log_files"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    total_events = Column(Integer, default=0, nullable=False)
    invalid_events = Column(Integer, default=0, nullable=False)
    uploaded_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    security_logs = relationship("SecurityLog", back_populates="log_file", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="log_file")


class SecurityLog(Base):
    __tablename__ = "security_logs"

    id = Column(Integer, primary_key=True, index=True)
    file_id = Column(Integer, ForeignKey("log_files.id", ondelete="CASCADE"), nullable=True, index=True)
    timestamp = Column(DateTime, index=True, nullable=False)
    ip_address = Column(String(45), index=True, nullable=False)
    username = Column(String(100), index=True, nullable=False)
    event_type = Column(String(50), nullable=False, default="LOGIN")  # LOGIN, LOGOUT, FILE_ACCESS, etc.
    status = Column(String(50), nullable=False, default="FAILED")     # SUCCESS, FAILED

    log_file = relationship("LogFile", back_populates="security_logs")


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    file_id = Column(Integer, ForeignKey("log_files.id", ondelete="SET NULL"), nullable=True, index=True)
    ip_address = Column(String(45), index=True, nullable=False)
    username = Column(String(100), nullable=True)
    threat_type = Column(String(100), nullable=False)  # BRUTE_FORCE, MULTIPLE_USERNAMES, SUSPICIOUS_ACTIVITY, etc.
    severity = Column(String(20), nullable=False, default="MEDIUM")  # HIGH, MEDIUM, LOW
    failed_attempts = Column(Integer, default=0, nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(20), default="OPEN", nullable=False)  # OPEN, INVESTIGATING, RESOLVED
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    log_file = relationship("LogFile", back_populates="alerts")
    notes = relationship("AlertNote", back_populates="alert", cascade="all, delete-orphan", order_by="desc(AlertNote.created_at)")


class AlertNote(Base):
    __tablename__ = "alert_notes"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(Integer, ForeignKey("alerts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    note = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    alert = relationship("Alert", back_populates="notes")
    user = relationship("User", back_populates="alert_notes")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="audit_logs")


class DetectionConfig(Base):
    __tablename__ = "detection_configs"

    id = Column(Integer, primary_key=True, index=True)
    brute_force_threshold = Column(Integer, default=5, nullable=False)
    brute_force_window_minutes = Column(Integer, default=5, nullable=False)
    credential_stuffing_users = Column(Integer, default=3, nullable=False)
    credential_stuffing_window_minutes = Column(Integer, default=10, nullable=False)
    high_rate_threshold = Column(Integer, default=15, nullable=False)
    high_rate_window_seconds = Column(Integer, default=60, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class BlockedIP(Base):
    __tablename__ = "blocked_ips"

    id = Column(Integer, primary_key=True, index=True)
    ip_address = Column(String(45), unique=True, index=True, nullable=False)
    reason = Column(Text, default="Quarantined by SOC analyst", nullable=False)
    blocked_by = Column(String(100), default="Security Analyst", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
