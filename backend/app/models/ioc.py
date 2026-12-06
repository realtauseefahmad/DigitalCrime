from app.extensions import db
from .base import TimestampMixin


class IOCRule(TimestampMixin, db.Model):
    __tablename__ = "ioc_rules"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(128), unique=True, nullable=False)
    rule_type = db.Column(
        db.String(32), nullable=False, index=True
    )  # IP_INDICATOR, FILE_HASH, EXTENSION_MISMATCH, FILENAME_PATTERN, LOG_PATTERN
    pattern = db.Column(db.String(512), nullable=False)
    severity = db.Column(
        db.String(24), default="MEDIUM", nullable=False
    )  # CRITICAL, HIGH, MEDIUM, LOW, INFORMATIONAL
    description = db.Column(db.Text, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False, index=True)
    created_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "rule_type": self.rule_type,
            "pattern": self.pattern,
            "severity": self.severity,
            "description": self.description,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Alert(TimestampMixin, db.Model):
    __tablename__ = "alerts"

    id = db.Column(db.Integer, primary_key=True)
    alert_uid = db.Column(db.String(40), unique=True, nullable=False, index=True)
    case_id = db.Column(
        db.Integer, db.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    evidence_id = db.Column(
        db.Integer, db.ForeignKey("evidence.id", ondelete="SET NULL"), nullable=True, index=True
    )
    rule_id = db.Column(
        db.Integer, db.ForeignKey("ioc_rules.id", ondelete="SET NULL"), nullable=True
    )
    detection_rule = db.Column(db.String(128), nullable=False)
    explanation = db.Column(db.Text, nullable=False)
    severity = db.Column(
        db.String(24), default="MEDIUM", nullable=False, index=True
    )  # CRITICAL, HIGH, MEDIUM, LOW, INFORMATIONAL
    review_status = db.Column(
        db.String(24), default="UNREVIEWED", nullable=False, index=True
    )  # UNREVIEWED, REVIEWED, FALSE_POSITIVE, ESCALATED
    investigation_notes = db.Column(db.Text, nullable=True)
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)

    case = db.relationship("Case", back_populates="alerts")
    evidence = db.relationship("Evidence", lazy="joined")
    reviewed_by = db.relationship("User", foreign_keys=[reviewed_by_id], lazy="joined")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "alert_uid": self.alert_uid,
            "case_id": self.case_id,
            "evidence_id": self.evidence_id,
            "evidence_filename": (
                self.evidence.original_filename if self.evidence else None
            ),
            "rule_id": self.rule_id,
            "detection_rule": self.detection_rule,
            "explanation": self.explanation,
            "severity": self.severity,
            "review_status": self.review_status,
            "investigation_notes": self.investigation_notes,
            "reviewed_by": self.reviewed_by.full_name if self.reviewed_by else None,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
