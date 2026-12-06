from app.extensions import db
from .base import TimestampMixin


class Case(TimestampMixin, db.Model):
    __tablename__ = "cases"

    id = db.Column(db.Integer, primary_key=True)
    case_number = db.Column(db.String(32), unique=True, nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False, index=True)
    description = db.Column(db.Text, nullable=True)
    status = db.Column(
        db.String(32), default="OPEN", nullable=False, index=True
    )  # OPEN, IN_PROGRESS, UNDER_REVIEW, CLOSED, ARCHIVED
    priority = db.Column(
        db.String(24), default="MEDIUM", nullable=False, index=True
    )  # CRITICAL, HIGH, MEDIUM, LOW
    lead_investigator_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), nullable=False, index=True
    )
    collaboration_enabled = db.Column(db.Boolean, default=True, nullable=False)
    is_archived = db.Column(db.Boolean, default=False, nullable=False, index=True)

    lead_investigator = db.relationship("User", foreign_keys=[lead_investigator_id], lazy="joined")
    members = db.relationship(
        "CaseMember", back_populates="case", cascade="all, delete-orphan", lazy="selectin"
    )
    evidence_items = db.relationship(
        "Evidence", back_populates="case", cascade="all, delete-orphan", lazy="dynamic"
    )
    alerts = db.relationship(
        "Alert", back_populates="case", cascade="all, delete-orphan", lazy="dynamic"
    )
    reports = db.relationship(
        "Report", back_populates="case", cascade="all, delete-orphan", lazy="dynamic"
    )

    def to_dict(self, include_stats: bool = False) -> dict:
        data = {
            "id": self.id,
            "case_number": self.case_number,
            "title": self.title,
            "description": self.description,
            "status": self.status,
            "priority": self.priority,
            "lead_investigator_id": self.lead_investigator_id,
            "lead_investigator": (
                {
                    "id": self.lead_investigator.id,
                    "full_name": self.lead_investigator.full_name,
                    "username": self.lead_investigator.username,
                }
                if self.lead_investigator
                else None
            ),
            "collaboration_enabled": self.collaboration_enabled,
            "is_archived": self.is_archived,
            "members": [m.to_dict() for m in self.members],
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_stats:
            data["evidence_count"] = self.evidence_items.count()
            data["alert_count"] = self.alerts.count()
        return data


class CaseMember(TimestampMixin, db.Model):
    __tablename__ = "case_members"
    __table_args__ = (db.UniqueConstraint("case_id", "user_id", name="uq_case_member"),)

    id = db.Column(db.Integer, primary_key=True)
    case_id = db.Column(
        db.Integer, db.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    access_level = db.Column(db.String(32), default="INVESTIGATOR", nullable=False)  # LEAD, INVESTIGATOR, REVIEWER

    case = db.relationship("Case", back_populates="members")
    user = db.relationship("User", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "case_id": self.case_id,
            "user_id": self.user_id,
            "access_level": self.access_level,
            "user": (
                {
                    "id": self.user.id,
                    "full_name": self.user.full_name,
                    "username": self.user.username,
                    "email": self.user.email,
                }
                if self.user
                else None
            ),
        }
