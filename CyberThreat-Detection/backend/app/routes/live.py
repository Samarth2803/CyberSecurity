import asyncio
import ipaddress
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AuditLog, User
from ..auth import get_current_user
from ..services.live_stream import (
    SCENARIO_MODES,
    event_hub,
    format_sse,
    ingest_events_and_detect,
    simulator,
)

router = APIRouter(prefix="/live", tags=["Live Detection & Streaming"])


class LiveEventIn(BaseModel):
    timestamp: Optional[datetime] = None
    ip_address: str = Field(..., min_length=3, max_length=45)
    username: str = Field(..., min_length=1, max_length=100)
    event_type: str = Field(default="LOGIN", max_length=50)
    status: str = Field(default="FAILED", pattern="^(?i)(SUCCESS|FAILED)$")


class LiveIngestBatch(BaseModel):
    events: List[LiveEventIn] = Field(..., min_length=1, max_length=200)


class SimulatorStartRequest(BaseModel):
    mode: str = Field(default="mixed")
    interval_seconds: float = Field(default=1.0, ge=0.4, le=5.0)


def _validate_ip(raw_ip: str) -> str:
    ip_str = raw_ip.strip()
    try:
        ipaddress.ip_address(ip_str)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid IP address: '{ip_str}'",
        )
    return ip_str


@router.get("/status")
def get_live_status():
    """Retrieve real-time event hub and traffic simulator status."""
    snap = event_hub.snapshot()
    return {
        "stream": "ONLINE",
        "subscribers": snap["subscribers"],
        "session_events": snap["session_events"],
        "session_alerts": snap["session_alerts"],
        "started_at": snap["started_at"],
        "simulator": simulator.status(),
    }


@router.post("/ingest", status_code=status.HTTP_201_CREATED)
def ingest_live_events(
    payload: LiveIngestBatch,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Real-time telemetry ingestion endpoint.
    Accepts 1–200 security events, persists them, executes threat detection immediately,
    and broadcasts events + newly triggered alerts to connected SSE monitors.
    """
    normalized = []
    for ev in payload.events:
        normalized.append({
            "timestamp": ev.timestamp or datetime.utcnow(),
            "ip_address": _validate_ip(ev.ip_address),
            "username": ev.username.strip(),
            "event_type": ev.event_type.upper().strip(),
            "status": ev.status.upper().strip(),
        })

    result = ingest_events_and_detect(db, normalized, source="live_api", hub=event_hub)
    if result["new_alerts_count"] > 0:
        db.add(AuditLog(
            user_id=current_user.id,
            action=(
                f"Live ingestion processed {result['ingested_count']} event(s); "
                f"triggered {result['new_alerts_count']} alert(s)"
            ),
        ))
        db.commit()
    return result


@router.post("/simulator/start")
async def start_simulator(
    payload: SimulatorStartRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Start the analyst-controlled live traffic simulator for real-time testing."""
    if payload.mode not in SCENARIO_MODES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported mode '{payload.mode}'. Allowed: {', '.join(sorted(SCENARIO_MODES))}",
        )
    sim_state = simulator.start(mode=payload.mode, interval_seconds=payload.interval_seconds)
    db.add(AuditLog(
        user_id=current_user.id,
        action=f"Started live traffic simulator (mode={sim_state['mode']}, interval={sim_state['interval_seconds']}s)",
    ))
    db.commit()
    return {"message": "Live traffic simulator started", "simulator": sim_state}


@router.post("/simulator/stop")
async def stop_simulator(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stop the live traffic simulator."""
    sim_state = await simulator.stop()
    db.add(AuditLog(
        user_id=current_user.id,
        action="Stopped live traffic simulator",
    ))
    db.commit()
    return {"message": "Live traffic simulator stopped", "simulator": sim_state}


@router.get("/stream")
async def stream_live_events(request: Request):
    """
    Server-Sent Events (SSE) stream pushing real-time security logs, alerts,
    and simulator status updates to authenticated SOC dashboards.
    """
    loop = asyncio.get_running_loop()
    queue = event_hub.subscribe(loop)

    async def event_generator():
        try:
            snap = event_hub.snapshot()
            snap["simulator"] = simulator.status()
            yield format_sse("snapshot", snap)

            while True:
                if await request.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield format_sse(msg["type"], msg["data"])
                except asyncio.TimeoutError:
                    yield format_sse("heartbeat", {
                        "timestamp": datetime.utcnow().isoformat(),
                        "simulator": simulator.status(),
                    })
        except asyncio.CancelledError:
            pass
        finally:
            event_hub.unsubscribe(loop, queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
