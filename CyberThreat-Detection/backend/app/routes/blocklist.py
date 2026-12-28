import ipaddress
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import BlockedIP, AuditLog, User
from ..schemas import BlockedIPCreate, BlockedIPOut
from ..auth import get_optional_user

router = APIRouter(prefix="/blocklist", tags=["Containment & Blocklist"])


def _validate_ip(raw_ip: str) -> str:
    ip_str = raw_ip.strip()
    try:
        ipaddress.ip_address(ip_str)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid IP address format: '{ip_str}'"
        )
    return ip_str


@router.get("", response_model=List[BlockedIPOut])
def list_blocked_ips(db: Session = Depends(get_db)):
    """List all quarantined / blocked IP addresses."""
    return db.query(BlockedIP).order_by(BlockedIP.created_at.desc()).all()


@router.post("", response_model=BlockedIPOut, status_code=status.HTTP_201_CREATED)
def block_ip(
    payload: BlockedIPCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_optional_user)
):
    """Add an IP address to the containment blocklist."""
    ip_str = _validate_ip(payload.ip_address)
    existing = db.query(BlockedIP).filter(BlockedIP.ip_address == ip_str).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"IP address {ip_str} is already blocked."
        )

    actor_name = current_user.name if current_user else "Security Analyst"
    user_id = current_user.id if current_user else None
    reason = (payload.reason or "Quarantined by SOC analyst").strip()

    entry = BlockedIP(
        ip_address=ip_str,
        reason=reason,
        blocked_by=actor_name
    )
    db.add(entry)
    db.add(AuditLog(
        user_id=user_id,
        action=f"Blocked IP {ip_str} (Reason: {reason[:120]})"
    ))
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{ip_address}")
def unblock_ip(
    ip_address: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_optional_user)
):
    """Remove an IP address from the containment blocklist."""
    ip_str = _validate_ip(ip_address)
    entry = db.query(BlockedIP).filter(BlockedIP.ip_address == ip_str).first()
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"IP address {ip_str} is not in the blocklist."
        )

    user_id = current_user.id if current_user else None
    db.delete(entry)
    db.add(AuditLog(
        user_id=user_id,
        action=f"Unblocked IP {ip_str}"
    ))
    db.commit()
    return {"message": f"IP address {ip_str} removed from blocklist.", "ip_address": ip_str}
