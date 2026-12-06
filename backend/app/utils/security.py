import os
import re
import uuid
from pathlib import Path
from werkzeug.utils import secure_filename

ALLOWED_EVIDENCE_EXTENSIONS = {
    "txt", "log", "csv", "json", "jsonl", "xml", "pdf", "doc", "docx",
    "xls", "xlsx", "png", "jpg", "jpeg", "gif", "bmp", "zip", "tar", "gz",
    "pcap", "pcapng", "evtx", "eml", "msg", "exe", "dll", "bin", "dat", "sh", "ps1", "py", "js"
}


def sanitize_filename(filename: str) -> str:
    """Sanitize a user-provided filename to prevent path traversal and control characters."""
    cleaned = secure_filename(filename or "unnamed_evidence")
    if not cleaned:
        cleaned = f"evidence_{uuid.uuid4().hex[:8]}"
    return cleaned[:200]


def generate_storage_filename(original_filename: str) -> str:
    """Generate a non-executable UUID-based filename for safe evidence storage."""
    ext = Path(original_filename).suffix.lower()
    ext = re.sub(r"[^a-z0-9.]", "", ext)[:16]
    return f"{uuid.uuid4().hex}{ext}.evd"


def safe_join_storage(base_dir: str, *paths: str) -> str:
    """Join paths safely and verify the target remains strictly inside base_dir."""
    base = Path(base_dir).resolve()
    target = (base.joinpath(*paths)).resolve()
    if not str(target).startswith(str(base)):
        raise ValueError("Path traversal attempt detected.")
    return str(target)


def extract_extension(filename: str) -> str:
    """Extract normalized lowercase extension without leading dot."""
    ext = Path(filename).suffix.lower().lstrip(".")
    return ext[:32]
