import pytest
from datetime import datetime, timedelta
from backend.app.models import SecurityLog
from backend.app.services.threat_detector import ThreatDetector

def test_brute_force_detection_positive():
    """Verify that 5 failed logins within 5 minutes triggers a HIGH severity alert."""
    base_time = datetime(2026, 11, 1, 10, 0, 0)
    ip = "192.168.1.10"
    
    logs = [
        SecurityLog(
            file_id=1,
            timestamp=base_time + timedelta(seconds=i * 30),
            ip_address=ip,
            username="admin",
            event_type="LOGIN",
            status="FAILED"
        )
        for i in range(6)
    ]

    alerts = ThreatDetector._detect_brute_force(ip, logs)
    assert len(alerts) >= 1
    assert alerts[0]["threat_type"] == "BRUTE_FORCE"
    assert alerts[0]["severity"] == "HIGH"
    assert alerts[0]["failed_attempts"] == 6
    assert alerts[0]["ip_address"] == ip

def test_brute_force_detection_negative_under_threshold():
    """Verify that 4 failed logins does NOT trigger a brute-force alert."""
    base_time = datetime(2026, 11, 1, 10, 0, 0)
    ip = "192.168.1.10"

    logs = [
        SecurityLog(
            file_id=1,
            timestamp=base_time + timedelta(seconds=i * 30),
            ip_address=ip,
            username="admin",
            event_type="LOGIN",
            status="FAILED"
        )
        for i in range(4)
    ]

    alerts = ThreatDetector._detect_brute_force(ip, logs)
    assert len(alerts) == 0

def test_brute_force_detection_negative_outside_window():
    """Verify that 5 failed logins spread over 2 hours do NOT trigger brute force."""
    base_time = datetime(2026, 11, 1, 10, 0, 0)
    ip = "192.168.1.10"

    logs = [
        SecurityLog(
            file_id=1,
            timestamp=base_time + timedelta(minutes=i * 20),
            ip_address=ip,
            username="admin",
            event_type="LOGIN",
            status="FAILED"
        )
        for i in range(5)
    ]

    alerts = ThreatDetector._detect_brute_force(ip, logs)
    assert len(alerts) == 0

def test_credential_stuffing_detection():
    """Verify that >= 3 distinct usernames from same IP in 10 minutes triggers MEDIUM alert."""
    base_time = datetime(2026, 11, 1, 10, 0, 0)
    ip = "10.0.0.99"
    users = ["user1", "user2", "user3"]

    logs = [
        SecurityLog(
            file_id=1,
            timestamp=base_time + timedelta(minutes=i * 2),
            ip_address=ip,
            username=users[i],
            event_type="LOGIN",
            status="FAILED"
        )
        for i in range(3)
    ]

    alerts = ThreatDetector._detect_credential_stuffing(ip, logs)
    assert len(alerts) >= 1
    assert alerts[0]["threat_type"] == "MULTIPLE_USERNAMES"
    assert alerts[0]["severity"] == "MEDIUM"
