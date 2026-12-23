import io
import re
from datetime import datetime
from typing import Dict, List, Tuple, Any
import pandas as pd

# Regular expressions for log parsing
IPV4_PATTERN = re.compile(r'\b(?:\d{1,3}\.){3}\d{1,3}\b')
TIMESTAMP_PATTERNS = [
    r'\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?',  # 2026-11-01 10:00:00 or ISO
    r'\d{2}/\w{3}/\d{4}:\d{2}:\d{2}:\d{2}',                                      # 01/Nov/2026:10:00:00
    r'\w{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}'                                      # Nov  1 10:00:00 (Syslog)
]

ALLOWED_EXTENSIONS = {".txt", ".log", ".csv"}
MAX_FILE_SIZE = 15 * 1024 * 1024  # 15 MB limit

class LogParsingError(Exception):
    pass

class LogParser:
    """Service to parse and validate security log files in TXT, LOG, and CSV formats."""

    @staticmethod
    def validate_file(filename: str, file_size: int) -> None:
        """Validate file extension and file size."""
        ext = None
        for allowed in ALLOWED_EXTENSIONS:
            if filename.lower().endswith(allowed):
                ext = allowed
                break
        if not ext:
            raise LogParsingError(
                f"Unsupported file format '{filename}'. Allowed formats: {', '.join(ALLOWED_EXTENSIONS)}"
            )
        if file_size > MAX_FILE_SIZE:
            raise LogParsingError(
                f"File size exceeds maximum limit of {MAX_FILE_SIZE // (1024 * 1024)}MB."
            )

    @classmethod
    def parse_txt_line(cls, line: str) -> Dict[str, Any]:
        """
        Parse a single log line.
        Supports sample format:
        2026-11-01 10:00:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
        as well as common comma/tab/space formats.
        """
        line = line.strip()
        if not line or line.startswith("#"):
            return None

        # 1. Check for pipe-delimited format
        parts = [p.strip() for p in line.split("|")]
        if len(parts) >= 5:
            # Timestamp
            raw_ts = parts[0]
            ts = cls._parse_timestamp(raw_ts)
            
            # IP
            ip_match = IPV4_PATTERN.search(parts[1])
            ip = ip_match.group(0) if ip_match else parts[1].strip()

            # Key-value extraction for username, event, status
            kv = {}
            for p in parts[2:]:
                if "=" in p:
                    k, v = p.split("=", 1)
                    kv[k.strip().lower()] = v.strip()
                elif ":" in p:
                    k, v = p.split(":", 1)
                    kv[k.strip().lower()] = v.strip()

            username = kv.get("username") or kv.get("user") or parts[2].replace("username=", "").strip()
            event_type = kv.get("event") or kv.get("event_type") or kv.get("action") or "LOGIN"
            status = kv.get("status") or kv.get("result") or "FAILED"

            if ts and ip and username:
                return {
                    "timestamp": ts,
                    "ip_address": ip,
                    "username": username,
                    "event_type": event_type.upper(),
                    "status": status.upper()
                }

        # 2. General regex-based extraction for other unstructured or structured lines
        # Timestamp
        ts = None
        for pattern in TIMESTAMP_PATTERNS:
            match = re.search(pattern, line)
            if match:
                ts = cls._parse_timestamp(match.group(0))
                if ts:
                    break

        # IP address
        ip_match = IPV4_PATTERN.search(line)
        ip = ip_match.group(0) if ip_match else None

        # Username
        user_match = re.search(r'(?:username|user|usr|account)[=:\s]+([a-zA-Z0-9_\.\-]+)', line, re.IGNORECASE)
        username = user_match.group(1) if user_match else None

        # Event type
        event_match = re.search(r'(?:event|action|type)[=:\s]+([a-zA-Z0-9_\-]+)', line, re.IGNORECASE)
        event_type = event_match.group(1).upper() if event_match else "LOGIN"

        # Status
        status = "FAILED"
        if re.search(r'\b(SUCCESS|SUCCEEDED|OK|ACCEPTED|200)\b', line, re.IGNORECASE):
            status = "SUCCESS"
        elif re.search(r'\b(FAILED|FAILURE|DENIED|INVALID|ERROR|401|403)\b', line, re.IGNORECASE):
            status = "FAILED"

        if ts and ip and username:
            return {
                "timestamp": ts,
                "ip_address": ip,
                "username": username,
                "event_type": event_type,
                "status": status
            }

        return None

    @classmethod
    def _parse_timestamp(cls, raw: str) -> datetime:
        """Helper to parse timestamps in common date formats."""
        raw = raw.strip()
        # Clean common enclosing characters
        raw = raw.strip("[]()\"'")
        formats = [
            "%Y-%m-%d %H:%M:%S",
            "%Y-%m-%dT%H:%M:%S",
            "%Y-%m-%d %H:%M:%S.%f",
            "%Y-%m-%dT%H:%M:%S.%f",
            "%Y/%m/%d %H:%M:%S",
            "%d/%b/%Y:%H:%M:%S",
            "%m/%d/%Y %H:%M:%S",
            "%b %d %H:%M:%S"
        ]
        for fmt in formats:
            try:
                dt = datetime.strptime(raw, fmt)
                if dt.year == 1900:  # Syslog format has no year
                    dt = dt.replace(year=datetime.utcnow().year)
                return dt
            except ValueError:
                continue

        # Try pandas fallback
        try:
            return pd.to_datetime(raw).to_pydatetime()
        except Exception:
            return None

    @classmethod
    def parse_csv(cls, content: bytes) -> Tuple[List[Dict[str, Any]], int, List[str]]:
        """Parse CSV log file content."""
        valid_records = []
        invalid_count = 0
        errors = []

        try:
            df = pd.read_csv(io.BytesIO(content))
        except Exception as e:
            raise LogParsingError(f"Failed to parse CSV file: {str(e)}")

        # Map column names case-insensitively
        col_map = {}
        for col in df.columns:
            cleaned = col.strip().lower().replace(" ", "_")
            if cleaned in ["timestamp", "date_time", "datetime", "date", "time"]:
                col_map["timestamp"] = col
            elif cleaned in ["ip_address", "ip", "source_ip", "src_ip", "client_ip"]:
                col_map["ip_address"] = col
            elif cleaned in ["username", "user", "account", "login_user"]:
                col_map["username"] = col
            elif cleaned in ["event_type", "event", "action", "type"]:
                col_map["event_type"] = col
            elif cleaned in ["status", "result", "state", "login_status"]:
                col_map["status"] = col

        required = ["timestamp", "ip_address", "username"]
        missing = [r for r in required if r not in col_map]
        if missing:
            raise LogParsingError(f"CSV missing mandatory columns: {missing}. Found: {list(df.columns)}")

        for idx, row in df.iterrows():
            try:
                raw_ts = str(row[col_map["timestamp"]])
                ts = cls._parse_timestamp(raw_ts)
                ip = str(row[col_map["ip_address"]]).strip()
                user = str(row[col_map["username"]]).strip()
                
                event_type = str(row[col_map["event_type"]]).strip().upper() if "event_type" in col_map else "LOGIN"
                raw_status = str(row[col_map["status"]]).strip().upper() if "status" in col_map else "FAILED"
                status = "SUCCESS" if "SUCC" in raw_status or raw_status == "OK" else "FAILED"

                if not ts or not ip or not user or not IPV4_PATTERN.search(ip):
                    invalid_count += 1
                    continue

                valid_records.append({
                    "timestamp": ts,
                    "ip_address": ip,
                    "username": user,
                    "event_type": event_type,
                    "status": status
                })
            except Exception as e:
                invalid_count += 1
                if len(errors) < 5:
                    errors.append(f"Row {idx + 1}: {str(e)}")

        return valid_records, invalid_count, errors

    @classmethod
    def parse_txt(cls, content: bytes) -> Tuple[List[Dict[str, Any]], int, List[str]]:
        """Parse TXT or LOG file content."""
        valid_records = []
        invalid_count = 0
        errors = []

        try:
            text = content.decode("utf-8", errors="replace")
        except Exception as e:
            raise LogParsingError(f"Failed to decode text file: {str(e)}")

        lines = text.splitlines()
        for idx, line in enumerate(lines):
            line_str = line.strip()
            if not line_str or line_str.startswith("#"):
                continue

            parsed = cls.parse_txt_line(line_str)
            if parsed:
                valid_records.append(parsed)
            else:
                invalid_count += 1
                if len(errors) < 5:
                    errors.append(f"Line {idx + 1} could not be parsed: '{line_str[:50]}...'")

        return valid_records, invalid_count, errors

    @classmethod
    def parse_file(cls, filename: str, content: bytes) -> Tuple[List[Dict[str, Any]], int, List[str]]:
        """Validate and parse log file according to format."""
        cls.validate_file(filename, len(content))

        if filename.lower().endswith(".csv"):
            return cls.parse_csv(content)
        else:
            return cls.parse_txt(content)
