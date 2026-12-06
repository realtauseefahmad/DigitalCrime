import csv
import io
import json
import re
from datetime import datetime, timezone
from app.extensions import db
from app.models.log import LogFile, TimelineEvent
from app.utils.audit import record_audit_log

SUPPORTED_LOG_FORMATS = [
    {
        "format": "SYSLOG",
        "description": "Standard Linux/Unix RFC 3164 Syslog (e.g., Dec  6 10:15:30 host sshd[1234]: Failed password...)",
    },
    {
        "format": "APACHE_ACCESS",
        "description": "Apache/Nginx Common or Combined Access Log",
    },
    {
        "format": "JSON_LINES",
        "description": "Newline-delimited JSON logs with timestamp, source, event_type, severity, message",
    },
    {
        "format": "CSV_LOG",
        "description": "Generic CSV logs with header (timestamp, source, event_type, severity, description)",
    },
    {
        "format": "WINDOWS_EVENT_CSV",
        "description": "Windows Event Viewer CSV export (Level, Date and Time, Source, Event ID, Task Category)",
    },
]

SYSLOG_RE = re.compile(
    r"^([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\s+(\S+)\s+([^\s:]+)(?:\[\d+\])?:\s+(.*)$"
)
APACHE_RE = re.compile(
    r'^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([A-Z]+)\s+(\S+)[^"]*"\s+(\d{3})\s+(\S+)'
)


def _parse_iso_or_common_ts(value: str) -> datetime | None:
    value = (value or "").strip()
    if not value:
        return None
    for fmt in (
        "%Y-%m-%dT%H:%M:%S.%fZ",
        "%Y-%m-%dT%H:%M:%SZ",
        "%Y-%m-%dT%H:%M:%S%z",
        "%Y-%m-%d %H:%M:%S",
        "%Y/%m/%d %H:%M:%S",
        "%m/%d/%Y %I:%M:%S %p",
        "%d/%b/%Y:%H:%M:%S %z",
    ):
        try:
            dt = datetime.strptime(value, fmt)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt
        except ValueError:
            continue
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def _infer_severity_from_text(text: str) -> str:
    lower = text.lower()
    if any(k in lower for k in ("critical", "emerg", "panic", "fatal", "exfiltrat")):
        return "CRITICAL"
    if any(k in lower for k in ("error", "failed", "denied", "unauthorized", "invalid user", "sudo:")):
        return "HIGH"
    if any(k in lower for k in ("warn", "timeout", "retry", "404", "403")):
        return "MEDIUM"
    return "INFO"


def detect_log_format(content: str, filename: str) -> str:
    lines = [ln.strip() for ln in content.splitlines() if ln.strip()][:10]
    if not lines:
        return "SYSLOG"
    first = lines[0]
    if first.startswith("{"):
        return "JSON_LINES"
    if "Date and Time" in first and "Event ID" in first:
        return "WINDOWS_EVENT_CSV"
    if filename.lower().endswith(".csv") or ("," in first and "timestamp" in first.lower()):
        return "CSV_LOG"
    if APACHE_RE.match(first):
        return "APACHE_ACCESS"
    return "SYSLOG"


def parse_and_store_log(
    case_id: int,
    user_id: int,
    filename: str,
    raw_content: str,
    requested_format: str = "AUTO",
    evidence_id: int | None = None,
) -> dict:
    """
    Parse supported log formats into TimelineEvents gracefully.
    Malformed lines are counted and skipped without crashing the job.
    """
    log_format = (
        detect_log_format(raw_content, filename)
        if requested_format == "AUTO"
        else requested_format
    )

    log_file = LogFile(
        case_id=case_id,
        evidence_id=evidence_id,
        uploaded_by_id=user_id,
        filename=filename,
        log_format=log_format,
        status="PROCESSING",
    )
    db.session.add(log_file)
    db.session.flush()

    lines = raw_content.splitlines()
    total_lines = 0
    parsed_count = 0
    malformed_count = 0
    events_to_add: list[TimelineEvent] = []

    if log_format in ("CSV_LOG", "WINDOWS_EVENT_CSV"):
        reader = csv.DictReader(io.StringIO(raw_content))
        for row in reader:
            total_lines += 1
            try:
                if log_format == "WINDOWS_EVENT_CSV":
                    ts = _parse_iso_or_common_ts(row.get("Date and Time", ""))
                    if not ts:
                        malformed_count += 1
                        continue
                    level = (row.get("Level") or "INFO").upper()
                    if level == "WARNING":
                        level = "MEDIUM"
                    elif level == "ERROR":
                        level = "HIGH"
                    elif level == "INFORMATION":
                        level = "INFO"
                    ev = TimelineEvent(
                        case_id=case_id,
                        log_file_id=log_file.id,
                        evidence_id=evidence_id,
                        event_timestamp=ts,
                        event_type=f"WIN_EVENT_{row.get('Event ID', 'UNKNOWN')}",
                        source=row.get("Source") or "WindowsEventLog",
                        severity=level if level in ("CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO") else "INFO",
                        description=row.get("Task Category") or json.dumps(row),
                        raw_line=json.dumps(row),
                    )
                else:
                    ts = _parse_iso_or_common_ts(
                        row.get("timestamp") or row.get("time") or row.get("date") or ""
                    )
                    if not ts:
                        malformed_count += 1
                        continue
                    desc = row.get("description") or row.get("message") or json.dumps(row)
                    sev = (row.get("severity") or row.get("level") or _infer_severity_from_text(desc)).upper()
                    ev = TimelineEvent(
                        case_id=case_id,
                        log_file_id=log_file.id,
                        evidence_id=evidence_id,
                        event_timestamp=ts,
                        event_type=(row.get("event_type") or "CSV_EVENT")[:64],
                        source=(row.get("source") or filename)[:128],
                        severity=sev if sev in ("CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO") else "INFO",
                        description=desc,
                        raw_line=json.dumps(row),
                    )
                events_to_add.append(ev)
                parsed_count += 1
            except Exception:
                malformed_count += 1
    else:
        current_year = datetime.now(timezone.utc).year
        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue
            total_lines += 1
            try:
                if log_format == "JSON_LINES":
                    obj = json.loads(stripped)
                    ts = _parse_iso_or_common_ts(
                        str(obj.get("timestamp") or obj.get("time") or obj.get("@timestamp") or "")
                    )
                    if not ts:
                        malformed_count += 1
                        continue
                    desc = str(obj.get("message") or obj.get("msg") or obj.get("description") or stripped)
                    sev = str(obj.get("severity") or obj.get("level") or _infer_severity_from_text(desc)).upper()
                    ev = TimelineEvent(
                        case_id=case_id,
                        log_file_id=log_file.id,
                        evidence_id=evidence_id,
                        event_timestamp=ts,
                        event_type=str(obj.get("event_type") or "JSON_LOG_EVENT")[:64],
                        source=str(obj.get("source") or obj.get("host") or filename)[:128],
                        severity=sev if sev in ("CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO") else "INFO",
                        description=desc,
                        raw_line=stripped,
                        extra_data=obj,
                    )
                elif log_format == "APACHE_ACCESS":
                    m = APACHE_RE.match(stripped)
                    if not m:
                        malformed_count += 1
                        continue
                    ip, ts_str, method, path, status_code, _size = m.groups()
                    ts = _parse_iso_or_common_ts(ts_str)
                    if not ts:
                        malformed_count += 1
                        continue
                    code_int = int(status_code)
                    sev = "HIGH" if code_int >= 500 else ("MEDIUM" if code_int in (401, 403, 404) else "INFO")
                    ev = TimelineEvent(
                        case_id=case_id,
                        log_file_id=log_file.id,
                        evidence_id=evidence_id,
                        event_timestamp=ts,
                        event_type=f"HTTP_{method}_{status_code}",
                        source=ip[:128],
                        severity=sev,
                        description=f"{ip} {method} {path} -> HTTP {status_code}",
                        raw_line=stripped,
                        extra_data={"ip": ip, "method": method, "path": path, "status": code_int},
                    )
                else:  # SYSLOG
                    m = SYSLOG_RE.match(stripped)
                    if not m:
                        malformed_count += 1
                        continue
                    ts_part, host, proc, msg = m.groups()
                    ts = datetime.strptime(f"{current_year} {ts_part}", "%Y %b %d %H:%M:%S").replace(
                        tzinfo=timezone.utc
                    )
                    ev = TimelineEvent(
                        case_id=case_id,
                        log_file_id=log_file.id,
                        evidence_id=evidence_id,
                        event_timestamp=ts,
                        event_type=proc.upper()[:64],
                        source=host[:128],
                        severity=_infer_severity_from_text(msg),
                        description=msg,
                        raw_line=stripped,
                    )
                events_to_add.append(ev)
                parsed_count += 1
            except Exception:
                malformed_count += 1

    if events_to_add:
        db.session.add_all(events_to_add)

    log_file.total_lines = total_lines
    log_file.parsed_events = parsed_count
    log_file.malformed_lines = malformed_count
    log_file.status = "COMPLETED"
    db.session.commit()

    # Evaluate log events against IOC rules
    from app.services.ioc_service import evaluate_timeline_events_iocs

    alerts_created = evaluate_timeline_events_iocs(case_id, events_to_add, evidence_id=evidence_id)

    record_audit_log(
        user_id=user_id,
        action="LOG_ANALYZED",
        resource_type="LOG_FILE",
        resource_id=log_file.id,
        details={
            "filename": filename,
            "format": log_format,
            "parsed_events": parsed_count,
            "malformed_lines": malformed_count,
            "alerts_created": len(alerts_created),
        },
    )

    return {
        "log_file": log_file.to_dict(),
        "alerts_created": len(alerts_created),
    }
