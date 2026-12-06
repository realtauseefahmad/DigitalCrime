from app.extensions import db
from .base import TimestampMixin


class LogFile(TimestampMixin, db.Model):
    __tablename__ = "log_files"

    id = db.Column(db.Integer, primary_key=True)
    case_id = db.Column(
        db.Integer, db.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    evidence_id = db.Column(
        db.Integer, db.ForeignKey("evidence.id", ondelete="SET NULL"), nullable=True, index=True
    )
    uploaded_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    filename = db.Column(db.String(255), nullable=False)
    log_format = db.Column(
        db.String(32), nullable=False, index=True
    )  # SYSLOG, APACHE_ACCESS, JSON_LINES, CSV_LOG, WINDOWS_EVENT_CSV
    total_lines = db.Column(db.Integer, default=0, nullable=False)
    parsed_events = db.Column(db.Integer, default=0, nullable=False)
    malformed_lines = db.Column(db.Integer, default=0, nullable=False)
    status = db.Column(db.String(24), default="COMPLETED", nullable=False)

    events = db.relationship(
        "TimelineEvent", back_populates="log_file", cascade="all, delete-orphan", lazy="dynamic"
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "case_id": self.case_id,
            "evidence_id": self.evidence_id,
            "uploaded_by_id": self.uploaded_by_id,
            "filename": self.filename,
            "log_format": self.log_format,
            "total_lines": self.total_lines,
            "parsed_events": self.parsed_events,
            "malformed_lines": self.malformed_lines,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class TimelineEvent(TimestampMixin, db.Model):
    __tablename__ = "timeline_events"

    id = db.Column(db.Integer, primary_key=True)
    case_id = db.Column(
        db.Integer, db.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    log_file_id = db.Column(
        db.Integer, db.ForeignKey("log_files.id", ondelete="CASCADE"), nullable=True, index=True
    )
    evidence_id = db.Column(
        db.Integer, db.ForeignKey("evidence.id", ondelete="SET NULL"), nullable=True, index=True
    )
    event_timestamp = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    event_type = db.Column(db.String(64), nullable=False, index=True)
    source = db.Column(db.String(128), nullable=False, index=True)
    severity = db.Column(
        db.String(24), default="INFO", nullable=False, index=True
    )  # CRITICAL, HIGH, MEDIUM, LOW, INFO
    description = db.Column(db.Text, nullable=False)
    raw_line = db.Column(db.Text, nullable=True)
    extra_data = db.Column(db.JSON, nullable=True)

    log_file = db.relationship("LogFile", back_populates="events")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "case_id": self.case_id,
            "log_file_id": self.log_file_id,
            "evidence_id": self.evidence_id,
            "event_timestamp": (
                self.event_timestamp.isoformat() if self.event_timestamp else None
            ),
            "event_type": self.event_type,
            "source": self.source,
            "severity": self.severity,
            "description": self.description,
            "raw_line": self.raw_line,
            "extra_data": self.extra_data,
        }
