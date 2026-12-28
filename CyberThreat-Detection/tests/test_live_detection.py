import asyncio
import pytest
from datetime import datetime, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.database import Base, get_db
from backend.app.main import app
from backend.app.services.live_stream import LiveEventHub, event_hub, format_sse, ingest_events_and_detect
from backend.app.services.threat_detector import ThreatDetector


@pytest.fixture(autouse=True)
def reset_thresholds():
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
def live_client():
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
        reg = tc.post(
            "/auth/register",
            json={"name": "Live Tester", "email": "live@example.com", "password": "StrongTestPassword!1"},
        )
        assert reg.status_code == 201
        token = tc.post(
            "/auth/login",
            json={"email": "live@example.com", "password": "StrongTestPassword!1"},
        ).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        yield tc, TestingSessionLocal, headers
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_live_endpoints_require_auth(live_client):
    tc, _, _ = live_client
    assert tc.get("/live/status").status_code == 401
    assert tc.get("/live/stream").status_code == 401
    assert tc.post("/live/ingest", json={"events": [{"ip_address": "10.0.0.1", "username": "u"}]}).status_code == 401
    assert tc.post("/live/simulator/start", json={"mode": "mixed"}).status_code == 401
    assert tc.post("/live/simulator/stop").status_code == 401


def test_live_ingest_triggers_immediate_brute_force_alert(live_client):
    tc, _, headers = live_client
    base = datetime(2026, 12, 28, 12, 0, 0)
    bad = tc.post(
        "/live/ingest",
        headers=headers,
        json={"events": [{"ip_address": "invalid-ip", "username": "admin"}]},
    )
    assert bad.status_code == 400

    batch = [
        {
            "timestamp": (base + timedelta(seconds=i * 20)).isoformat(),
            "ip_address": "203.0.113.77",
            "username": "admin",
            "event_type": "LOGIN",
            "status": "FAILED",
        }
        for i in range(5)
    ]
    res = tc.post("/live/ingest", headers=headers, json={"events": batch})
    assert res.status_code == 201
    body = res.json()
    assert body["ingested_count"] == 5
    assert body["new_alerts_count"] == 1
    assert body["alerts"][0]["threat_type"] == "BRUTE_FORCE"
    assert body["alerts"][0]["severity"] == "HIGH"


def test_live_simulator_validation_and_lifecycle(live_client):
    tc, _, headers = live_client
    bad_mode = tc.post("/live/simulator/start", headers=headers, json={"mode": "unknown_mode"})
    assert bad_mode.status_code == 400

    started = tc.post(
        "/live/simulator/start",
        headers=headers,
        json={"mode": "normal", "interval_seconds": 1.0},
    )
    assert started.status_code == 200
    assert started.json()["simulator"]["running"] is True

    status_res = tc.get("/live/status", headers=headers)
    assert status_res.status_code == 200
    assert status_res.json()["simulator"]["running"] is True

    stopped = tc.post("/live/simulator/stop", headers=headers)
    assert stopped.status_code == 200
    assert stopped.json()["simulator"]["running"] is False


def test_live_event_hub_and_sse_formatting():
    hub = LiveEventHub(max_buffer=3)
    hub.publish("log", {"ip_address": "10.0.0.1"})
    hub.publish("log", {"ip_address": "10.0.0.2"})
    hub.publish("log", {"ip_address": "10.0.0.3"})
    hub.publish("log", {"ip_address": "10.0.0.4"})
    snap = hub.snapshot()
    assert len(snap["events"]) == 3
    assert snap["events"][0]["ip_address"] == "10.0.0.2"
    assert snap["session_events"] == 4

    frame = format_sse("alert", {"id": 1, "severity": "HIGH"})
    assert frame.startswith("event: alert\ndata: ")
    assert frame.endswith("\n\n")
