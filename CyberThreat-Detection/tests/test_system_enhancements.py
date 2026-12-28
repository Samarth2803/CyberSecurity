import pytest
from datetime import datetime, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.database import Base, get_db
from backend.app.main import app
from backend.app.models import SecurityLog, Alert, LogFile, User
from backend.app.auth import hash_password
from backend.app.services.threat_detector import ThreatDetector


@pytest.fixture(autouse=True)
def reset_detector_thresholds():
    orig = (
        ThreatDetector.BRUTE_FORCE_THRESHOLD,
        ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES,
        ThreatDetector.CREDENTIAL_STUFFING_USERS,
        ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES,
        ThreatDetector.HIGH_RATE_THRESHOLD,
        ThreatDetector.HIGH_RATE_WINDOW_SECONDS,
    )
    yield
    (
        ThreatDetector.BRUTE_FORCE_THRESHOLD,
        ThreatDetector.BRUTE_FORCE_WINDOW_MINUTES,
        ThreatDetector.CREDENTIAL_STUFFING_USERS,
        ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES,
        ThreatDetector.HIGH_RATE_THRESHOLD,
        ThreatDetector.HIGH_RATE_WINDOW_SECONDS,
    ) = orig


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        # Register initial admin account through the real auth endpoint
        reg = tc.post(
            "/auth/register",
            json={
                "name": "Test Admin",
                "email": "admin@example.com",
                "password": "StrongTestPassword!1",
            },
        )
        assert reg.status_code == 201
        assert reg.json()["role"] == "admin"

        login = tc.post(
            "/auth/login",
            json={"email": "admin@example.com", "password": "StrongTestPassword!1"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]
        auth_headers = {"Authorization": f"Bearer {token}"}

        yield tc, TestingSessionLocal, auth_headers
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_configurable_credential_stuffing_threshold():
    ThreatDetector.CREDENTIAL_STUFFING_USERS = 4
    ThreatDetector.CREDENTIAL_STUFFING_WINDOW_MINUTES = 5
    base = datetime(2026, 12, 1, 12, 0, 0)
    logs = [
        SecurityLog(file_id=1, timestamp=base + timedelta(seconds=i * 30), ip_address="198.51.100.1", username=u, event_type="LOGIN", status="FAILED")
        for i, u in enumerate(["u1", "u2", "u3"])
    ]
    assert ThreatDetector._detect_credential_stuffing("198.51.100.1", logs) == []

    logs.append(SecurityLog(file_id=1, timestamp=base + timedelta(seconds=90), ip_address="198.51.100.1", username="u4", event_type="LOGIN", status="FAILED"))
    alerts = ThreatDetector._detect_credential_stuffing("198.51.100.1", logs)
    assert len(alerts) == 1
    assert alerts[0]["threat_type"] == "MULTIPLE_USERNAMES"


def test_configurable_high_rate_threshold():
    ThreatDetector.HIGH_RATE_THRESHOLD = 6
    ThreatDetector.HIGH_RATE_WINDOW_SECONDS = 30
    base = datetime(2026, 12, 1, 12, 0, 0)
    logs = [
        SecurityLog(file_id=1, timestamp=base + timedelta(seconds=i * 3), ip_address="203.0.113.9", username="bot", event_type="LOGIN", status="FAILED")
        for i in range(7)
    ]
    alerts = ThreatDetector._detect_high_rate("203.0.113.9", logs)
    assert len(alerts) == 1
    assert alerts[0]["threat_type"] == "HIGH_RATE_REQUESTS"


def test_risk_score_bounds_and_block_bonus():
    low = ThreatDetector.calculate_ip_risk_score(0, 5, 1, [], is_blocked=False)
    assert low == 0
    mid = ThreatDetector.calculate_ip_risk_score(5, 5, 1, ["HIGH"], is_blocked=False)
    blocked = ThreatDetector.calculate_ip_risk_score(5, 5, 1, ["HIGH"], is_blocked=True)
    assert blocked == mid + 10
    capped = ThreatDetector.calculate_ip_risk_score(50, 50, 10, ["CRITICAL", "HIGH", "HIGH"], is_blocked=True)
    assert capped == 100


def test_auth_required_on_protected_routes_and_role_safety(client):
    tc, _, headers = client
    # Public health endpoints stay accessible
    assert tc.get("/").status_code == 200
    assert tc.get("/health").status_code == 200

    # Protected routes strictly reject unauthenticated requests
    for path in [
        "/auth/me",
        "/dashboard/summary",
        "/logs",
        "/alerts",
        "/detection/results",
        "/reports/alerts",
        "/settings/config",
        "/settings/audit",
        "/blocklist",
    ]:
        assert tc.get(path).status_code == 401, f"Expected 401 on {path}"

    # Subsequent public registration cannot self-assign admin role
    reg2 = tc.post(
        "/auth/register",
        json={
            "name": "Second Analyst",
            "email": "second@example.com",
            "password": "StrongTestPassword!2",
            "role": "admin",
        },
    )
    assert reg2.status_code == 201
    assert reg2.json()["role"] == "analyst"

    # Security headers are present on responses
    me = tc.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.headers.get("x-content-type-options") == "nosniff"
    assert me.headers.get("x-frame-options") == "DENY"


def test_config_persistence_and_dynamic_rules(client):
    tc, _, headers = client
    res = tc.post(
        "/settings/config",
        headers=headers,
        json={
            "brute_force_threshold": 7,
            "brute_force_window_minutes": 8,
            "credential_stuffing_users": 4,
            "credential_stuffing_window_minutes": 12,
            "high_rate_threshold": 25,
            "high_rate_window_seconds": 90,
        },
    )
    assert res.status_code == 200
    assert res.json()["persisted"] is True

    det = tc.get("/detection/results", headers=headers).json()
    assert det["thresholds"]["brute_force_threshold"] == 7
    assert det["thresholds"]["high_rate_threshold"] == 25
    assert "7 or more" in det["rules"][0]["condition"]
    assert "90 seconds" in det["rules"][3]["condition"]


def test_blocklist_lifecycle_and_validation(client):
    tc, _, headers = client
    bad = tc.post("/blocklist", headers=headers, json={"ip_address": "not-an-ip", "reason": "bad"})
    assert bad.status_code == 400

    created = tc.post("/blocklist", headers=headers, json={"ip_address": "203.0.113.55", "reason": "Brute force"})
    assert created.status_code == 201
    dup = tc.post("/blocklist", headers=headers, json={"ip_address": "203.0.113.55", "reason": "dup"})
    assert dup.status_code == 409

    listed = tc.get("/blocklist", headers=headers).json()
    assert len(listed) == 1
    assert listed[0]["ip_address"] == "203.0.113.55"

    removed = tc.delete("/blocklist/203.0.113.55", headers=headers)
    assert removed.status_code == 200
    assert tc.get("/blocklist", headers=headers).json() == []


def test_bulk_alert_status_and_file_delete_and_audit(client):
    tc, SessionLocal, headers = client
    db = SessionLocal()
    lf = LogFile(filename="batch.csv", total_events=2, invalid_events=0)
    db.add(lf)
    db.commit()
    db.refresh(lf)

    db.add_all([
        SecurityLog(file_id=lf.id, timestamp=datetime(2026, 12, 1, 10, 0), ip_address="198.51.100.2", username="a", event_type="LOGIN", status="FAILED"),
        SecurityLog(file_id=lf.id, timestamp=datetime(2026, 12, 1, 10, 1), ip_address="198.51.100.2", username="a", event_type="LOGIN", status="FAILED"),
    ])
    a1 = Alert(file_id=lf.id, ip_address="198.51.100.2", threat_type="BRUTE_FORCE", severity="HIGH", failed_attempts=5, description="d1", status="OPEN")
    a2 = Alert(file_id=lf.id, ip_address="198.51.100.3", threat_type="MULTIPLE_USERNAMES", severity="MEDIUM", failed_attempts=3, description="d2", status="OPEN")
    db.add_all([a1, a2])
    db.commit()
    ids = [a1.id, a2.id]
    file_id = lf.id
    db.close()

    bulk = tc.post("/alerts/bulk-status", headers=headers, json={"alert_ids": ids, "status": "RESOLVED"})
    assert bulk.status_code == 200
    assert bulk.json()["updated_count"] == 2

    deleted = tc.delete(f"/logs/files/{file_id}", headers=headers)
    assert deleted.status_code == 200
    assert tc.get("/logs", headers=headers).json() == []

    audit = tc.get("/settings/audit", headers=headers).json()
    assert len(audit) >= 2
    assert any("Bulk updated" in e["action"] for e in audit)
    assert any("Deleted log file" in e["action"] for e in audit)
