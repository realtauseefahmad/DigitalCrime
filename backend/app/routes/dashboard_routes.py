from flask import Blueprint, jsonify
from sqlalchemy import func
from app.extensions import db
from app.models.case import Case, CaseMember
from app.models.evidence import Evidence
from app.models.ioc import Alert
from app.models.audit import AuditLog
from app.middleware.auth import require_auth, get_current_user

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/v1/dashboard")


@dashboard_bp.get("/stats")
@require_auth
def get_dashboard_stats():
    user = get_current_user()
    is_admin = user.role and user.role.name == "ADMIN"

    if is_admin:
        case_query = Case.query
    else:
        member_case_ids = db.session.query(CaseMember.case_id).filter(CaseMember.user_id == user.id)
        case_query = Case.query.filter(
            (Case.lead_investigator_id == user.id) | (Case.id.in_(member_case_ids))
        )

    accessible_case_ids = [c.id for c in case_query.all()]

    total_cases = len(accessible_case_ids)
    active_cases = (
        case_query.filter(Case.status.in_(["OPEN", "IN_PROGRESS", "UNDER_REVIEW"]), Case.is_archived.is_(False)).count()
        if total_cases
        else 0
    )
    closed_cases = case_query.filter(Case.status == "CLOSED").count() if total_cases else 0

    if accessible_case_ids:
        ev_query = Evidence.query.filter(Evidence.case_id.in_(accessible_case_ids))
        total_evidence = ev_query.count()
        completed_analyses = ev_query.filter(Evidence.analysis_status == "COMPLETED").count()
        pending_analyses = ev_query.filter(Evidence.analysis_status.in_(["QUEUED", "PROCESSING"])).count()
        failed_analyses = ev_query.filter(Evidence.analysis_status == "FAILED").count()
        suspicious_indicators = Alert.query.filter(Alert.case_id.in_(accessible_case_ids)).count()
        unreviewed_alerts = Alert.query.filter(
            Alert.case_id.in_(accessible_case_ids), Alert.review_status == "UNREVIEWED"
        ).count()

        recent_cases = [
            c.to_dict(include_stats=True)
            for c in case_query.order_by(Case.updated_at.desc()).limit(5).all()
        ]
        recent_evidence = [
            e.to_dict() for e in ev_query.order_by(Evidence.created_at.desc()).limit(5).all()
        ]
        status_rows = (
            db.session.query(Case.status, func.count(Case.id))
            .filter(Case.id.in_(accessible_case_ids))
            .group_by(Case.status)
            .all()
        )
        alert_sev_rows = (
            db.session.query(Alert.severity, func.count(Alert.id))
            .filter(Alert.case_id.in_(accessible_case_ids))
            .group_by(Alert.severity)
            .all()
        )
    else:
        total_evidence = completed_analyses = pending_analyses = failed_analyses = 0
        suspicious_indicators = unreviewed_alerts = 0
        recent_cases = []
        recent_evidence = []
        status_rows = []
        alert_sev_rows = []

    activity_query = AuditLog.query if is_admin else AuditLog.query.filter_by(user_id=user.id)
    recent_activities = [a.to_dict() for a in activity_query.order_by(AuditLog.created_at.desc()).limit(8).all()]

    return jsonify(
        {
            "success": True,
            "stats": {
                "total_cases": total_cases,
                "active_investigations": active_cases,
                "closed_cases": closed_cases,
                "total_evidence": total_evidence,
                "completed_analyses": completed_analyses,
                "pending_analyses": pending_analyses,
                "failed_analyses": failed_analyses,
                "suspicious_indicators": suspicious_indicators,
                "unreviewed_alerts": unreviewed_alerts,
            },
            "charts": {
                "case_status_distribution": {status: count for status, count in status_rows},
                "evidence_processing": {
                    "COMPLETED": completed_analyses,
                    "PENDING": pending_analyses,
                    "FAILED": failed_analyses,
                },
                "alerts_by_severity": {sev: count for sev, count in alert_sev_rows},
            },
            "recent_investigations": recent_cases,
            "recent_evidence": recent_evidence,
            "recent_activities": recent_activities,
        }
    )
