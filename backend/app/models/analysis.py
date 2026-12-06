from app.extensions import db
from .base import TimestampMixin


class AnalysisJob(TimestampMixin, db.Model):
    __tablename__ = "analysis_jobs"

    id = db.Column(db.Integer, primary_key=True)
    job_uid = db.Column(db.String(64), unique=True, nullable=False, index=True)
    evidence_id = db.Column(
        db.Integer, db.ForeignKey("evidence.id", ondelete="CASCADE"), nullable=False, index=True
    )
    case_id = db.Column(
        db.Integer, db.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status = db.Column(
        db.String(24), default="QUEUED", nullable=False, index=True
    )  # QUEUED, PROCESSING, COMPLETED, FAILED
    attempts = db.Column(db.Integer, default=0, nullable=False)
    error_message = db.Column(db.Text, nullable=True)
    started_at = db.Column(db.DateTime(timezone=True), nullable=True)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)

    evidence = db.relationship("Evidence", back_populates="analysis_jobs")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "job_uid": self.job_uid,
            "evidence_id": self.evidence_id,
            "case_id": self.case_id,
            "status": self.status,
            "attempts": self.attempts,
            "error_message": self.error_message,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AnalysisResult(TimestampMixin, db.Model):
    __tablename__ = "analysis_results"

    id = db.Column(db.Integer, primary_key=True)
    evidence_id = db.Column(
        db.Integer, db.ForeignKey("evidence.id", ondelete="CASCADE"), nullable=False, index=True
    )
    job_id = db.Column(
        db.Integer, db.ForeignKey("analysis_jobs.id", ondelete="CASCADE"), nullable=True
    )
    analyzer_name = db.Column(db.String(64), nullable=False)
    summary = db.Column(db.Text, nullable=True)
    metadata_json = db.Column(db.JSON, nullable=False, default=dict)
    findings_count = db.Column(db.Integer, default=0, nullable=False)

    evidence = db.relationship("Evidence", back_populates="analysis_results")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "evidence_id": self.evidence_id,
            "job_id": self.job_id,
            "analyzer_name": self.analyzer_name,
            "summary": self.summary,
            "metadata": self.metadata_json,
            "findings_count": self.findings_count,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
