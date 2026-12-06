from app.extensions import db
from .base import TimestampMixin


class Report(TimestampMixin, db.Model):
    __tablename__ = "reports"

    id = db.Column(db.Integer, primary_key=True)
    report_uid = db.Column(db.String(40), unique=True, nullable=False, index=True)
    case_id = db.Column(
        db.Integer, db.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    generated_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    report_format = db.Column(db.String(16), nullable=False)  # PDF, CSV, JSON
    file_path = db.Column(db.String(512), nullable=False)
    file_size = db.Column(db.BigInteger, default=0, nullable=False)
    summary_snapshot = db.Column(db.JSON, nullable=True)

    case = db.relationship("Case", back_populates="reports")
    generated_by = db.relationship("User", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "report_uid": self.report_uid,
            "case_id": self.case_id,
            "case_number": self.case.case_number if self.case else None,
            "generated_by": self.generated_by.full_name if self.generated_by else None,
            "title": self.title,
            "report_format": self.report_format,
            "file_size": self.file_size,
            "summary_snapshot": self.summary_snapshot,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
