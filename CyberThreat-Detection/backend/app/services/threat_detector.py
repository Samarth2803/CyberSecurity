from datetime import datetime, timedelta
from typing import List, Dict, Any, Tuple, Optional
from sqlalchemy.orm import Session
from ..models import SecurityLog, Alert, LogFile

class ThreatDetector:
    """
    SOC Threat Detection Engine:
    - Rule 1: Brute-Force Attack Detection (>= 5 failed logins from same IP within 5 minutes) -> HIGH
    - Rule 2: Credential Stuffing / Multiple Usernames (>= 3 distinct usernames from same IP within 10 minutes) -> MEDIUM
    - Rule 3: Repeated Failed Logins (3-4 failed attempts within 10 minutes) -> MEDIUM
    - Rule 4: High Request Rate Anomaly (> 15 requests from same IP in 1 minute) -> LOW
    """

    # Configurable detection thresholds
    BRUTE_FORCE_THRESHOLD: int = 5
    BRUTE_FORCE_WINDOW_MINUTES: int = 5
    CREDENTIAL_STUFFING_USERS: int = 3
    CREDENTIAL_STUFFING_WINDOW_MINUTES: int = 10
    HIGH_RATE_THRESHOLD: int = 15
    HIGH_RATE_WINDOW_SECONDS: int = 60

    @classmethod
    def apply_config(cls, config_obj: Any) -> None:
        """Apply a persisted DetectionConfig row onto the runtime engine."""
        cls.BRUTE_FORCE_THRESHOLD = int(config_obj.brute_force_threshold)
        cls.BRUTE_FORCE_WINDOW_MINUTES = int(config_obj.brute_force_window_minutes)
        cls.CREDENTIAL_STUFFING_USERS = int(config_obj.credential_stuffing_users)
        cls.CREDENTIAL_STUFFING_WINDOW_MINUTES = int(config_obj.credential_stuffing_window_minutes)
        cls.HIGH_RATE_THRESHOLD = int(config_obj.high_rate_threshold)
        cls.HIGH_RATE_WINDOW_SECONDS = int(config_obj.high_rate_window_seconds)

    @classmethod
    def calculate_ip_risk_score(
        cls,
        failed_count: int,
        total_count: int,
        distinct_users: int,
        alert_severities: List[str],
        is_blocked: bool = False,
    ) -> int:
        """
        Compute a transparent, deterministic IP risk score (0–100):
        - Failure ratio / volume: up to 35 pts
        - Distinct targeted accounts: up to 20 pts
        - Triggered alert severities (CRITICAL=30, HIGH=25, MEDIUM=15, LOW=8): up to 45 pts
        - Active containment block bonus: +10 pts (capped at 100)
        """
        score = 0
        if total_count > 0:
            score += min(20, int((failed_count / total_count) * 20))
        score += min(15, failed_count * 3)
        if distinct_users >= 2:
            score += min(20, distinct_users * 5)
        severity_weights = {"CRITICAL": 30, "HIGH": 25, "MEDIUM": 15, "LOW": 8}
        sev_pts = sum(severity_weights.get(s.upper(), 5) for s in alert_severities)
        score += min(45, sev_pts)
        if is_blocked:
            score += 10
        return min(100, max(0, score))

    @classmethod
    def detect_threats(
        cls,
        db: Session,
        file_id: Optional[int] = None,
        save_to_db: bool = True
    ) -> Tuple[List[Alert], int, int]:
        """
        Run detection analysis on security logs.
        Returns: (generated_alerts, total_scanned_events, duplicate_count)
        """
        query = db.query(SecurityLog)
        if file_id:
            query = query.filter(SecurityLog.file_id == file_id)

        logs: List[SecurityLog] = query.order_by(SecurityLog.timestamp.asc()).all()
        total_scanned = len(logs)
        if not logs:
            return [], 0, 0

        # Group logs by IP address
        logs_by_ip: Dict[str, List[SecurityLog]] = {}
        for log in logs:
            logs_by_ip.setdefault(log.ip_address, []).append(log)

        potential_alerts: List[Dict[str, Any]] = []

        # Analyze each IP
        for ip, ip_logs in logs_by_ip.items():
            # Rule 1: Brute-Force Attack (5+ failed logins within 5 mins)
            bf_alerts = cls._detect_brute_force(ip, ip_logs)
            potential_alerts.extend(bf_alerts)

            # Rule 2: Multiple Usernames / Credential Stuffing (>= 3 distinct users within 10 mins)
            stuffing_alerts = cls._detect_credential_stuffing(ip, ip_logs)
            potential_alerts.extend(stuffing_alerts)

            # Rule 3: Repeated Failed Logins (3 to 4 failed attempts within 10 mins if no BF alert)
            has_bf = any(a["threat_type"] == "BRUTE_FORCE" for a in bf_alerts)
            if not has_bf:
                repeated_alerts = cls._detect_repeated_failures(ip, ip_logs)
                potential_alerts.extend(repeated_alerts)

            # Rule 4: High Request Rate (> 15 events in 1 min)
            rate_alerts = cls._detect_high_rate(ip, ip_logs)
            potential_alerts.extend(rate_alerts)

        new_alerts: List[Alert] = []
        duplicate_count = 0

        # Existing alerts in database to prevent duplicates
        existing_alerts = db.query(Alert).all()
        existing_signatures = set()
        for ea in existing_alerts:
            # Signature: (ip, threat_type, round created_at to 10 min)
            sig_time = ea.created_at.strftime("%Y-%m-%d %H")
            existing_signatures.add((ea.ip_address, ea.threat_type, sig_time))

        batch_signatures = set()

        for candidate in potential_alerts:
            sig_time = candidate["created_at"].strftime("%Y-%m-%d %H")
            signature = (candidate["ip_address"], candidate["threat_type"], sig_time)

            if signature in existing_signatures or signature in batch_signatures:
                duplicate_count += 1
                continue

            batch_signatures.add(signature)

            alert_obj = Alert(
                file_id=candidate.get("file_id") or file_id,
                ip_address=candidate["ip_address"],
                username=candidate.get("username"),
                threat_type=candidate["threat_type"],
                severity=candidate["severity"],
                failed_attempts=candidate["failed_attempts"],
                description=candidate["description"],
                status="OPEN",
                created_at=candidate["created_at"]
            )
            new_alerts.append(alert_obj)

        if save_to_db and new_alerts:
            db.add_all(new_alerts)
            db.commit()
            for a in new_alerts:
                db.refresh(a)

        return new_alerts, total_scanned, duplicate_count

    @classmethod
    def _detect_brute_force(cls, ip: str, logs: List[SecurityLog]) -> List[Dict[str, Any]]:
        """
        Condition: Five or more failed login attempts from same IP within a 5-minute window.
        Severity: HIGH
        """
        alerts = []
        failed_logs = [l for l in logs if l.status == "FAILED" and l.event_type == "LOGIN"]
        if len(failed_logs) < cls.BRUTE_FORCE_THRESHOLD:
            return alerts

        n = len(failed_logs)
        i = 0
        while i < n:
            window_start = failed_logs[i].timestamp
            window_end = window_start + timedelta(minutes=cls.BRUTE_FORCE_WINDOW_MINUTES)
            
            # Find all failures within this 5-minute window
            window_events = []
            j = i
            while j < n and failed_logs[j].timestamp <= window_end:
                window_events.append(failed_logs[j])
                j += 1

            if len(window_events) >= cls.BRUTE_FORCE_THRESHOLD:
                users = list({e.username for e in window_events})
                first_ts = window_events[0].timestamp.strftime("%Y-%m-%d %H:%M:%S")
                last_ts = window_events[-1].timestamp.strftime("%Y-%m-%d %H:%M:%S")
                
                desc = (
                    f"CRITICAL: Brute-Force Attack detected! Source IP {ip} recorded "
                    f"{len(window_events)} consecutive failed login attempts between "
                    f"{first_ts} and {last_ts} targeting account(s): {', '.join(users)}. "
                    f"Threshold exceeded: >= {cls.BRUTE_FORCE_THRESHOLD} failed logins within a {cls.BRUTE_FORCE_WINDOW_MINUTES}-minute window."
                )

                alerts.append({
                    "file_id": window_events[0].file_id,
                    "ip_address": ip,
                    "username": ", ".join(users[:3]) + ("..." if len(users) > 3 else ""),
                    "threat_type": "BRUTE_FORCE",
                    "severity": "HIGH",
                    "failed_attempts": len(window_events),
                    "description": desc,
                    "created_at": window_events[-1].timestamp
                })
                # Skip forward past this window
                i = j
            else:
                i += 1

        return alerts

    @classmethod
    def _detect_credential_stuffing(cls, ip: str, logs: List[SecurityLog]) -> List[Dict[str, Any]]:
        """
        Condition: >= CREDENTIAL_STUFFING_USERS distinct usernames attempted from same IP
        within CREDENTIAL_STUFFING_WINDOW_MINUTES.
        Severity: MEDIUM
        """
        alerts = []
        login_logs = [l for l in logs if l.event_type == "LOGIN"]
        n = len(login_logs)
        if n < cls.CREDENTIAL_STUFFING_USERS:
            return alerts

        i = 0
        while i < n:
            window_start = login_logs[i].timestamp
            window_end = window_start + timedelta(minutes=cls.CREDENTIAL_STUFFING_WINDOW_MINUTES)
            
            window_events = []
            j = i
            while j < n and login_logs[j].timestamp <= window_end:
                window_events.append(login_logs[j])
                j += 1

            distinct_users = list({e.username for e in window_events})
            if len(distinct_users) >= cls.CREDENTIAL_STUFFING_USERS:
                failed_count = sum(1 for e in window_events if e.status == "FAILED")
                first_ts = window_events[0].timestamp.strftime("%Y-%m-%d %H:%M:%S")
                last_ts = window_events[-1].timestamp.strftime("%Y-%m-%d %H:%M:%S")

                desc = (
                    f"WARNING: Potential Credential Stuffing / User Enumeration detected. "
                    f"Source IP {ip} attempted logins using {len(distinct_users)} different usernames "
                    f"({', '.join(distinct_users)}) between {first_ts} and {last_ts} "
                    f"(window: {cls.CREDENTIAL_STUFFING_WINDOW_MINUTES} min, threshold: >= {cls.CREDENTIAL_STUFFING_USERS}). "
                    f"Total attempts: {len(window_events)}, Failed: {failed_count}."
                )

                alerts.append({
                    "file_id": window_events[0].file_id,
                    "ip_address": ip,
                    "username": ", ".join(distinct_users[:3]),
                    "threat_type": "MULTIPLE_USERNAMES",
                    "severity": "MEDIUM",
                    "failed_attempts": failed_count,
                    "description": desc,
                    "created_at": window_events[-1].timestamp
                })
                i = j
            else:
                i += 1

        return alerts

    @classmethod
    def _detect_repeated_failures(cls, ip: str, logs: List[SecurityLog]) -> List[Dict[str, Any]]:
        """
        Condition: 3 to 4 failed attempts within 10 minutes.
        Severity: MEDIUM
        """
        alerts = []
        failed_logs = [l for l in logs if l.status == "FAILED" and l.event_type == "LOGIN"]
        n = len(failed_logs)
        if n < 3:
            return alerts

        i = 0
        while i < n:
            window_start = failed_logs[i].timestamp
            window_end = window_start + timedelta(minutes=10)
            
            window_events = []
            j = i
            while j < n and failed_logs[j].timestamp <= window_end:
                window_events.append(failed_logs[j])
                j += 1

            if 3 <= len(window_events) < cls.BRUTE_FORCE_THRESHOLD:
                users = list({e.username for e in window_events})
                first_ts = window_events[0].timestamp.strftime("%Y-%m-%d %H:%M:%S")
                last_ts = window_events[-1].timestamp.strftime("%Y-%m-%d %H:%M:%S")

                desc = (
                    f"SUSPICIOUS: Repeated failed login attempts. IP {ip} recorded "
                    f"{len(window_events)} failed logins between {first_ts} and {last_ts} "
                    f"for user(s): {', '.join(users)}. Elevating for SOC analyst review."
                )

                alerts.append({
                    "file_id": window_events[0].file_id,
                    "ip_address": ip,
                    "username": ", ".join(users),
                    "threat_type": "REPEATED_FAILURES",
                    "severity": "MEDIUM",
                    "failed_attempts": len(window_events),
                    "description": desc,
                    "created_at": window_events[-1].timestamp
                })
                i = j
            else:
                i += 1

        return alerts

    @classmethod
    def _detect_high_rate(cls, ip: str, logs: List[SecurityLog]) -> List[Dict[str, Any]]:
        """
        Condition: > HIGH_RATE_THRESHOLD events within HIGH_RATE_WINDOW_SECONDS.
        Severity: LOW
        """
        alerts = []
        n = len(logs)
        if n <= cls.HIGH_RATE_THRESHOLD:
            return alerts

        i = 0
        while i < n:
            window_start = logs[i].timestamp
            window_end = window_start + timedelta(seconds=cls.HIGH_RATE_WINDOW_SECONDS)
            
            window_events = []
            j = i
            while j < n and logs[j].timestamp <= window_end:
                window_events.append(logs[j])
                j += 1

            if len(window_events) > cls.HIGH_RATE_THRESHOLD:
                failed_count = sum(1 for e in window_events if e.status == "FAILED")
                desc = (
                    f"NOTICE: Unusually frequent request rate detected. Source IP {ip} "
                    f"generated {len(window_events)} security events within {cls.HIGH_RATE_WINDOW_SECONDS} seconds "
                    f"(threshold: > {cls.HIGH_RATE_THRESHOLD}). Potential automated script, scanner or DoS probe."
                )

                alerts.append({
                    "file_id": window_events[0].file_id,
                    "ip_address": ip,
                    "username": window_events[0].username,
                    "threat_type": "HIGH_RATE_REQUESTS",
                    "severity": "LOW",
                    "failed_attempts": failed_count,
                    "description": desc,
                    "created_at": window_events[-1].timestamp
                })
                i = j
            else:
                i += 1

        return alerts
