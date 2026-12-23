import pytest
from datetime import datetime
from backend.app.services.log_parser import LogParser, LogParsingError

def test_parse_sample_txt_line():
    line = "2026-11-01 10:00:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED"
    res = LogParser.parse_txt_line(line)
    assert res is not None
    assert res["timestamp"] == datetime(2026, 11, 1, 10, 0, 0)
    assert res["ip_address"] == "192.168.1.10"
    assert res["username"] == "admin"
    assert res["event_type"] == "LOGIN"
    assert res["status"] == "FAILED"

def test_parse_success_line():
    line = "2026-11-01 10:03:00 | 192.168.1.20 | username=sam | event=LOGIN | status=SUCCESS"
    res = LogParser.parse_txt_line(line)
    assert res is not None
    assert res["ip_address"] == "192.168.1.20"
    assert res["username"] == "sam"
    assert res["status"] == "SUCCESS"

def test_parse_invalid_line():
    line = "Random malformed text with no IP or timestamp"
    res = LogParser.parse_txt_line(line)
    assert res is None

def test_parse_csv_content():
    csv_bytes = b"timestamp,ip_address,username,event_type,status\n2026-11-01 10:00:00,10.0.0.1,alice,LOGIN,SUCCESS\n2026-11-01 10:01:00,10.0.0.2,bob,LOGIN,FAILED\n"
    records, invalid, errors = LogParser.parse_csv(csv_bytes)
    assert len(records) == 2
    assert invalid == 0
    assert records[0]["username"] == "alice"
    assert records[0]["status"] == "SUCCESS"
    assert records[1]["username"] == "bob"
    assert records[1]["status"] == "FAILED"

def test_file_extension_validation():
    with pytest.raises(LogParsingError):
        LogParser.validate_file("malicious.exe", 1024)
