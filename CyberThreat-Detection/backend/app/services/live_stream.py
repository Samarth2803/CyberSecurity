import asyncio
import json
import logging
import random
import threading
from collections import deque
from datetime import datetime, timedelta
from typing import Any, Deque, Dict, List, Optional, Set, Tuple

from ..database import SessionLocal
from ..models import LogFile, SecurityLog
from .threat_detector import ThreatDetector

logger = logging.getLogger("cyberthreat.live")

LIVE_SOURCE_FILENAME = "live_stream_telemetry"
SCENARIO_MODES = {"mixed", "brute_force", "credential_stuffing", "high_rate", "normal"}


class LiveEventHub:
    """Thread-safe pub/sub event hub for real-time SSE streaming."""

    def __init__(self, max_buffer: int = 60):
        self._lock = threading.Lock()
        self._recent_events: Deque[Dict[str, Any]] = deque(maxlen=max_buffer)
        self._recent_alerts: Deque[Dict[str, Any]] = deque(maxlen=30)
        self._subscribers: Set[Tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = set()
        self._total_session_events = 0
        self._total_session_alerts = 0
        self._started_at = datetime.utcnow().isoformat()

    def subscribe(self, loop: asyncio.AbstractEventLoop) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=200)
        with self._lock:
            self._subscribers.add((loop, queue))
        return queue

    def unsubscribe(self, loop: asyncio.AbstractEventLoop, queue: asyncio.Queue) -> None:
        with self._lock:
            self._subscribers.discard((loop, queue))

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "events": list(self._recent_events),
                "alerts": list(self._recent_alerts),
                "session_events": self._total_session_events,
                "session_alerts": self._total_session_alerts,
                "started_at": self._started_at,
                "subscribers": len(self._subscribers),
            }

    def publish(self, event_type: str, payload: Dict[str, Any]) -> None:
        message = {"type": event_type, "data": payload}
        with self._lock:
            if event_type == "log":
                self._recent_events.append(payload)
                self._total_session_events += 1
            elif event_type == "alert":
                self._recent_alerts.append(payload)
                self._total_session_alerts += 1
            subs = list(self._subscribers)

        for loop, queue in subs:
            try:
                loop.call_soon_threadsafe(_safe_put, queue, message)
            except RuntimeError:
                pass


def _safe_put(queue: asyncio.Queue, item: Dict[str, Any]) -> None:
    if queue.full():
        try:
            queue.get_nowait()
        except asyncio.QueueEmpty:
            pass
    try:
        queue.put_nowait(item)
    except asyncio.QueueFull:
        pass


def format_sse(event_name: str, data: Dict[str, Any]) -> str:
    return f"event: {event_name}\ndata: {json.dumps(data, default=str)}\n\n"


def serialize_log(log: SecurityLog, source: str = "live") -> Dict[str, Any]:
    return {
        "id": log.id,
        "file_id": log.file_id,
        "timestamp": log.timestamp.isoformat(),
        "ip_address": log.ip_address,
        "username": log.username,
        "event_type": log.event_type,
        "status": log.status,
        "source": source,
    }


def serialize_alert(alert: Any) -> Dict[str, Any]:
    return {
        "id": alert.id,
        "file_id": alert.file_id,
        "ip_address": alert.ip_address,
        "username": alert.username,
        "threat_type": alert.threat_type,
        "severity": alert.severity,
        "failed_attempts": alert.failed_attempts,
        "description": alert.description,
        "status": alert.status,
        "created_at": alert.created_at.isoformat(),
    }


def get_or_create_live_log_file(db) -> LogFile:
    lf = db.query(LogFile).filter(LogFile.filename == LIVE_SOURCE_FILENAME).first()
    if not lf:
        lf = LogFile(filename=LIVE_SOURCE_FILENAME, total_events=0, invalid_events=0)
        db.add(lf)
        db.commit()
        db.refresh(lf)
    return lf


def ingest_events_and_detect(
    db,
    events: List[Dict[str, Any]],
    source: str = "live_api",
    hub: Optional[LiveEventHub] = None,
) -> Dict[str, Any]:
    """Persist live security events, immediately run threat detection, and broadcast SSE updates."""
    live_hub = hub or event_hub
    lf = get_or_create_live_log_file(db)

    db_logs: List[SecurityLog] = []
    for ev in events:
        ts = ev.get("timestamp") or datetime.utcnow()
        if isinstance(ts, str):
            ts = datetime.fromisoformat(ts.replace("Z", "+00:00")).replace(tzinfo=None)
        elif hasattr(ts, "tzinfo") and ts.tzinfo is not None:
            ts = ts.replace(tzinfo=None)
        db_logs.append(
            SecurityLog(
                file_id=lf.id,
                timestamp=ts,
                ip_address=str(ev["ip_address"]).strip(),
                username=str(ev["username"]).strip(),
                event_type=str(ev.get("event_type") or "LOGIN").upper().strip(),
                status=str(ev.get("status") or "FAILED").upper().strip(),
            )
        )

    db.add_all(db_logs)
    lf.total_events = (lf.total_events or 0) + len(db_logs)
    db.commit()
    for log in db_logs:
        db.refresh(log)

    new_alerts, scanned, dupes = ThreatDetector.detect_threats(
        db=db,
        file_id=lf.id,
        save_to_db=True,
    )

    serialized_logs = [serialize_log(l, source=source) for l in db_logs]
    serialized_alerts = [serialize_alert(a) for a in new_alerts]

    for sl in serialized_logs:
        live_hub.publish("log", sl)
    for sa in serialized_alerts:
        live_hub.publish("alert", sa)

    return {
        "ingested_count": len(serialized_logs),
        "new_alerts_count": len(serialized_alerts),
        "duplicate_alerts_skipped": dupes,
        "scanned_events": scanned,
        "events": serialized_logs,
        "alerts": serialized_alerts,
    }


class LiveTrafficSimulator:
    """Optional analyst-controlled synthetic traffic generator for real-time pipeline testing."""

    _NORMAL_USERS = ["alice", "bob", "sarah", "alex", "elena", "david", "maya", "ravi"]
    _NORMAL_IPS = ["10.0.4.12", "10.0.4.19", "10.0.4.25", "10.0.4.41", "192.168.10.22"]
    _TARGET_USERS = ["admin", "root", "postgres", "oracle", "devops", "backup", "supervisor", "service"]

    def __init__(self, hub: LiveEventHub):
        self._hub = hub
        self._task: Optional[asyncio.Task] = None
        self._running = False
        self._mode = "mixed"
        self._interval = 1.0
        self._tick = 0
        self._burst_ip_idx = 0

    def status(self) -> Dict[str, Any]:
        return {
            "running": self._running,
            "mode": self._mode,
            "interval_seconds": self._interval,
            "ticks_emitted": self._tick,
        }

    def start(self, mode: str = "mixed", interval_seconds: float = 1.0) -> Dict[str, Any]:
        clean_mode = mode if mode in SCENARIO_MODES else "mixed"
        clean_interval = max(0.4, min(5.0, float(interval_seconds)))
        self._mode = clean_mode
        self._interval = clean_interval

        if self._running and self._task and not self._task.done():
            self._hub.publish("simulator", self.status())
            return self.status()

        self._running = True
        self._task = asyncio.create_task(self._run_loop())
        self._hub.publish("simulator", self.status())
        logger.info(f"Live traffic simulator started (mode={self._mode}, interval={self._interval}s).")
        return self.status()

    async def stop(self) -> Dict[str, Any]:
        self._running = False
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        self._task = None
        self._hub.publish("simulator", self.status())
        logger.info("Live traffic simulator stopped.")
        return self.status()

    def _build_batch(self) -> List[Dict[str, Any]]:
        now = datetime.utcnow()
        self._tick += 1
        mode = self._mode

        if mode == "brute_force":
            attacker_ip = f"203.0.113.{(self._tick // 8) % 200 + 10}"
            return [{
                "timestamp": now,
                "ip_address": attacker_ip,
                "username": "admin",
                "event_type": "LOGIN",
                "status": "FAILED",
            }]

        if mode == "credential_stuffing":
            attacker_ip = f"198.51.100.{(self._tick // 6) % 200 + 20}"
            return [{
                "timestamp": now,
                "ip_address": attacker_ip,
                "username": self._TARGET_USERS[self._tick % len(self._TARGET_USERS)],
                "event_type": "LOGIN",
                "status": "FAILED",
            }]

        if mode == "high_rate":
            attacker_ip = f"192.0.2.{(self._tick // 10) % 200 + 5}"
            return [
                {
                    "timestamp": now + timedelta(milliseconds=i * 20),
                    "ip_address": attacker_ip,
                    "username": "scanner",
                    "event_type": "LOGIN",
                    "status": "FAILED",
                }
                for i in range(4)
            ]

        if mode == "normal":
            return [{
                "timestamp": now,
                "ip_address": random.choice(self._NORMAL_IPS),
                "username": random.choice(self._NORMAL_USERS),
                "event_type": random.choice(["LOGIN", "LOGIN", "FILE_ACCESS"]),
                "status": "SUCCESS" if random.random() > 0.1 else "FAILED",
            }]

        # Mixed mode: realistic corporate baseline + periodic attacks
        phase = self._tick % 16
        if 4 <= phase <= 9:
            # Brute-force wave (6 rapid failures from a distinct IP per wave)
            ip_octet = 50 + (self._tick // 16) % 180
            return [{
                "timestamp": now,
                "ip_address": f"203.0.113.{ip_octet}",
                "username": "admin",
                "event_type": "LOGIN",
                "status": "FAILED",
            }]
        if 11 <= phase <= 14:
            # Credential stuffing sweep
            ip_octet = 70 + (self._tick // 16) % 150
            return [{
                "timestamp": now,
                "ip_address": f"198.51.100.{ip_octet}",
                "username": self._TARGET_USERS[phase % len(self._TARGET_USERS)],
                "event_type": "LOGIN",
                "status": "FAILED",
            }]

        return [{
            "timestamp": now,
            "ip_address": random.choice(self._NORMAL_IPS),
            "username": random.choice(self._NORMAL_USERS),
            "event_type": "LOGIN",
            "status": "SUCCESS",
        }]

    async def _run_loop(self) -> None:
        try:
            while self._running:
                batch = self._build_batch()
                try:
                    await asyncio.to_thread(self._ingest_batch_sync, batch)
                except Exception as exc:
                    logger.error(f"Simulator batch error: {exc}")
                await asyncio.sleep(self._interval)
        except asyncio.CancelledError:
            pass

    def _ingest_batch_sync(self, batch: List[Dict[str, Any]]) -> None:
        if SessionLocal is None:
            return
        db = SessionLocal()
        try:
            ingest_events_and_detect(db, batch, source="simulator", hub=self._hub)
        finally:
            db.close()


event_hub = LiveEventHub()
simulator = LiveTrafficSimulator(event_hub)
