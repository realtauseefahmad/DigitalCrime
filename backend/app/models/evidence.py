from app.extensions import db
from .base import TimestampMixin


class Evidence(TimestampMixin, db.Model):
    __tablename__ = "evidence"

    id = db.Column(db.Integer, primary_key=True)
    evidence_uid = db.Column(db.String(40), unique=True, nullable=False, index=True)
    case_id = db.Column(
        db.Integer, db.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    uploaded_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    original_filename = db.Column(db.String(255), nullable=False)
    stored_filename = db.Column(db.String(255), unique=True, nullable=False)
    storage_path = db.Column(db.String(512), nullable=False)
    file_size = db.Column(db.BigInteger, nullable=False)
    file_extension = db.Column(db.String(32), nullable=True)
    mime_type = db.Column(db.String(128), nullable=True)
    detected_file_type = db.Column(db.String(128), nullable=True)
    sha256_hash = db.Column(db.String(64), nullable=True, index=True)
    is_duplicate = db.Column(db.Boolean, default=False, nullable=False, index=True)
    duplicate_of_id = db.Column(db.Integer, db.ForeignKey("evidence.id"), nullable=True)
    extension_mismatch = db.Column(db.Boolean, default=False, nullable=False, index=True)
    analysis_status = db.Column(
        db.String(24), default="QUEUED", nullable=False, index=True
    )  # QUEUED, PROCESSING, COMPLETED, FAILED
    file_created_at = db.Column(db.DateTime(timezone=True), nullable=True)
    file_modified_at = db.Column(db.DateTime(timezone=True), nullable=True)
    custody_notes = db.Column(db.Text, nullable=True)

    case = db.relationship("Case", back_populates="evidence_items")
    uploaded_by = db.relationship("User", foreign_keys=[uploaded_by_id], lazy="joined")
    hashes = db.relationship(
        "EvidenceHash", back_populates="evidence", cascade="all, delete-orphan", lazy="dynamic"
    )
    analysis_jobs = db.relationship(
        "AnalysisJob", back_populates="evidence", cascade="all, delete-orphan", lazy="dynamic"
    )
    analysis_results = db.relationship(
        "AnalysisResult", back_populates="evidence", cascade="all, delete-orphan", lazy="dynamic"
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "evidence_uid": self.evidence_uid,
            "case_id": self.case_id,
            "uploaded_by_id": self.uploaded_by_id,
            "uploaded_by": self.uploaded_by.full_name if self.uploaded_by else None,
            "original_filename": self.original_filename,
            "file_size": self.file_size,
            "file_extension": self.file_extension,
            "mime_type": self.mime_type,
            "detected_file_type": self.detected_file_type,
            "sha256_hash": self.sha256_hash,
            "is_duplicate": self.is_duplicate,
            "duplicate_of_id": self.duplicate_of_id,
            "extension_mismatch": self.extension_mismatch,
            "analysis_status": self.analysis_status,
            "file_created_at": self.file_created_at.isoformat() if self.file_created_at else None,
            "file_modified_at": (
                self.file_modified_at.isoformat() if self.file_modified_at else None
            ),
            "custody_notes": self.custody_notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class EvidenceHash(TimestampMixin, db.Model):
    __tablename__ = "evidence_hashes"

    id = db.Column(db.Integer, primary_key=True)
    evidence_id = db.Column(
        db.Integer, db.ForeignKey("evidence.id", ondelete="CASCADE"), nullable=False, index=True
    )
    algorithm = db.Column(db.String(20), default="SHA-256", nullable=False)
    hash_value = db.Column(db.String(128), nullable=False, index=True)
    verified = db.Column(db.Boolean, default=True, nullable=False)
    verification_type = db.Column(
        db.String(32), default="INITIAL_INGEST", nullable=False
    )  # INITIAL_INGEST, INTEGRITY_CHECK
    verified_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)

    evidence = db.relationship("Evidence", back_populates="hashes")
    verified_by = db.relationship("User", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "evidence_id": self.evidence_id,
            "algorithm": self.algorithm,
            "hash_value": self.hash_value,
            "verified": self.verified,
            "verification_type": self.verification_type,
            "verified_by": self.verified_by.full_name if self.verified_by else "System",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
