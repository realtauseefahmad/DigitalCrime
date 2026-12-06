import hashlib
import mimetypes
import os
from datetime import datetime, timezone
import filetype
from app.extensions import db
from app.models.evidence import Evidence, EvidenceHash
from app.models.analysis import AnalysisJob, AnalysisResult
from app.models.base import utcnow
from app.utils.audit import record_audit_log

CHUNK_SIZE = 65536  # 64 KB chunks for memory-efficient hashing of large files

# Map detected MIME/type categories to expected extensions
MIME_TO_EXPECTED_EXTENSIONS = {
    "application/pdf": {"pdf"},
    "image/png": {"png"},
    "image/jpeg": {"jpg", "jpeg"},
    "image/gif": {"gif"},
    "image/bmp": {"bmp"},
    "application/zip": {"zip", "docx", "xlsx", "pptx"},
    "application/gzip": {"gz", "tgz"},
    "application/x-tar": {"tar"},
    "application/x-msdownload": {"exe", "dll", "sys"},
    "application/x-executable": {"elf", "bin", "out"},
    "text/plain": {"txt", "log", "csv", "json", "jsonl", "xml", "sh", "py", "js", "ps1", "eml"},
    "application/json": {"json", "jsonl"},
    "text/csv": {"csv"},
    "text/xml": {"xml"},
}


def compute_sha256(file_path: str) -> str:
    """Compute SHA-256 hash of a file using 64KB chunked streaming."""
    sha256 = hashlib.sha256()
    with open(file_path, "rb") as f:
        while True:
            chunk = f.read(CHUNK_SIZE)
            if not chunk:
                break
            sha256.update(chunk)
    return sha256.hexdigest()


def detect_file_signature(file_path: str, original_filename: str) -> tuple[str, str]:
    """
    Detect actual file type using magic bytes (`filetype`) with safe text/MIME fallback.
    Returns (mime_type, detected_file_type).
    """
    kind = filetype.guess(file_path)
    if kind is not None:
        return kind.mime, f"{kind.extension.upper()} ({kind.mime})"

    # Check if file is UTF-8 / ASCII text
    try:
        with open(file_path, "rb") as f:
            sample = f.read(4096)
        if b"\x00" not in sample:
            sample.decode("utf-8", errors="strict")
            guessed_mime, _ = mimetypes.guess_type(original_filename)
            if guessed_mime and guessed_mime.startswith("text/"):
                return guessed_mime, f"Text / {guessed_mime}"
            if original_filename.lower().endswith((".json", ".jsonl")):
                return "application/json", "JSON Text (application/json)"
            if original_filename.lower().endswith((".log", ".txt", ".csv")):
                return "text/plain", "Plain Text / Log (text/plain)"
            return "text/plain", "Plain Text (text/plain)"
    except (UnicodeDecodeError, OSError):
        pass

    guessed_mime, _ = mimetypes.guess_type(original_filename)
    return (guessed_mime or "application/octet-stream", "Binary / Unknown (application/octet-stream)")


def check_extension_mismatch(file_extension: str | None, detected_mime: str) -> bool:
    """Compare declared file extension against detected MIME type."""
    if not file_extension:
        return False
    ext = file_extension.lower().lstrip(".")
    expected = MIME_TO_EXPECTED_EXTENSIONS.get(detected_mime)
    if expected is None:
        return False
    # Allow text-based formats when detected as text/plain
    if detected_mime == "text/plain" and ext in MIME_TO_EXPECTED_EXTENSIONS["text/plain"]:
        return False
    return ext not in expected


def run_evidence_analysis(evidence_id: int, job_id: int | None = None) -> dict:
    """
    Execute forensic metadata extraction, SHA-256 hashing, duplicate detection,
    extension mismatch detection, and IOC evaluation for an evidence item.
    """
    evidence = Evidence.query.get(evidence_id)
    if not evidence:
        raise ValueError(f"Evidence {evidence_id} not found")

    job = AnalysisJob.query.get(job_id) if job_id else None
    if job:
        job.status = "PROCESSING"
        job.attempts += 1
        job.started_at = utcnow()
    evidence.analysis_status = "PROCESSING"
    db.session.commit()

    try:
        file_path = evidence.storage_path
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Stored evidence file missing at {file_path}")

        stat = os.stat(file_path)
        sha256_hex = compute_sha256(file_path)
        mime_type, detected_type = detect_file_signature(file_path, evidence.original_filename)
        mismatch = check_extension_mismatch(evidence.file_extension, mime_type)

        # Duplicate detection across existing evidence (excluding self)
        prior_match = (
            Evidence.query.filter(
                Evidence.sha256_hash == sha256_hex,
                Evidence.id != evidence.id,
            )
            .order_by(Evidence.id.asc())
            .first()
        )

        evidence.sha256_hash = sha256_hex
        evidence.mime_type = mime_type
        evidence.detected_file_type = detected_type
        evidence.extension_mismatch = mismatch
        evidence.is_duplicate = prior_match is not None
        evidence.duplicate_of_id = prior_match.id if prior_match else None
        evidence.file_created_at = datetime.fromtimestamp(stat.st_ctime, tz=timezone.utc)
        evidence.file_modified_at = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc)
        evidence.analysis_status = "COMPLETED"

        # Record initial hash entry if not already recorded
        existing_hash = EvidenceHash.query.filter_by(
            evidence_id=evidence.id, verification_type="INITIAL_INGEST"
        ).first()
        if not existing_hash:
            db.session.add(
                EvidenceHash(
                    evidence_id=evidence.id,
                    algorithm="SHA-256",
                    hash_value=sha256_hex,
                    verified=True,
                    verification_type="INITIAL_INGEST",
                    verified_by_id=evidence.uploaded_by_id,
                )
            )

        metadata_summary = {
            "filename": evidence.original_filename,
            "file_size_bytes": evidence.file_size,
            "file_extension": evidence.file_extension,
            "mime_type": mime_type,
            "detected_file_type": detected_type,
            "sha256": sha256_hex,
            "extension_mismatch": mismatch,
            "is_duplicate": evidence.is_duplicate,
            "duplicate_of_evidence_uid": prior_match.evidence_uid if prior_match else None,
        }

        findings_count = (1 if mismatch else 0) + (1 if evidence.is_duplicate else 0)
        result = AnalysisResult(
            evidence_id=evidence.id,
            job_id=job.id if job else None,
            analyzer_name="ForensicMetadataAndHashAnalyzer",
            summary=(
                f"SHA-256 computed ({sha256_hex[:16]}...). "
                f"Detected type: {detected_type}. "
                + ("Extension mismatch detected. " if mismatch else "")
                + (f"Duplicate of {prior_match.evidence_uid}." if prior_match else "Unique hash.")
            ),
            metadata_json=metadata_summary,
            findings_count=findings_count,
        )
        db.session.add(result)

        if job:
            job.status = "COMPLETED"
            job.completed_at = utcnow()
        db.session.commit()

        # Run IOC detection on evidence
        from app.services.ioc_service import evaluate_evidence_iocs

        alerts_created = evaluate_evidence_iocs(evidence)

        record_audit_log(
            user_id=evidence.uploaded_by_id,
            action="EVIDENCE_ANALYZED",
            resource_type="EVIDENCE",
            resource_id=evidence.evidence_uid,
            details={
                "sha256": sha256_hex,
                "extension_mismatch": mismatch,
                "is_duplicate": evidence.is_duplicate,
                "alerts_created": len(alerts_created),
            },
        )
        return metadata_summary

    except Exception as exc:
        evidence.analysis_status = "FAILED"
        if job:
            job.status = "FAILED"
            job.error_message = str(exc)
            job.completed_at = utcnow()
        db.session.commit()
        raise


def verify_evidence_integrity(evidence_id: int, user_id: int) -> dict:
    """Recalculate SHA-256 of stored evidence file and compare against baseline hash."""
    evidence = Evidence.query.get(evidence_id)
    if not evidence:
        raise ValueError("Evidence not found")
    if not evidence.sha256_hash:
        raise ValueError("Baseline SHA-256 hash has not been computed yet")
    if not os.path.exists(evidence.storage_path):
        raise FileNotFoundError("Stored evidence file is missing from disk")

    recalculated = compute_sha256(evidence.storage_path)
    matches = recalculated == evidence.sha256_hash

    hash_record = EvidenceHash(
        evidence_id=evidence.id,
        algorithm="SHA-256",
        hash_value=recalculated,
        verified=matches,
        verification_type="INTEGRITY_CHECK",
        verified_by_id=user_id,
    )
    db.session.add(hash_record)
    db.session.commit()

    record_audit_log(
        user_id=user_id,
        action="EVIDENCE_INTEGRITY_VERIFIED",
        resource_type="EVIDENCE",
        resource_id=evidence.evidence_uid,
        details={"expected": evidence.sha256_hash, "actual": recalculated, "verified": matches},
        status="SUCCESS" if matches else "FAILURE",
    )

    return {
        "evidence_id": evidence.id,
        "evidence_uid": evidence.evidence_uid,
        "expected_sha256": evidence.sha256_hash,
        "recalculated_sha256": recalculated,
        "integrity_verified": matches,
        "verified_at": hash_record.created_at.isoformat(),
    }
