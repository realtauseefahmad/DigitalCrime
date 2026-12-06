from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.case import Case, CaseMember
from app.models.ioc import Alert, IOCRule
from app.models.base import utcnow
from app.schemas.validators import ValidationError, AlertReviewSchema, IOCRuleCreateSchema
from app.middleware.auth import require_permission, get_current_user, user_can_access_case
from app.utils.audit import record_audit_log

alert_bp = Blueprint("alerts", __name__, url_prefix="/api/v1")


@alert_bp.get("/alerts")
@require_permission("alert:read")
def list_alerts():
    user = get_current_user()
    case_id = request.args.get("case_id", type=int)
    severity = (request.args.get("severity") or "").strip().upper()
    review_status = (request.args.get("review_status") or "").strip().upper()
    search = (request.args.get("search") or "").strip()
    page = max(1, request.args.get("page", 1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", 25, type=int)))

    query = Alert.query
    if not (user.role and user.role.name == "ADMIN"):
        member_case_ids = db.session.query(CaseMember.case_id).filter(CaseMember.user_id == user.id)
        accessible_ids = db.session.query(Case.id).filter(
            (Case.lead_investigator_id == user.id) | (Case.id.in_(member_case_ids))
        )
        query = query.filter(Alert.case_id.in_(accessible_ids))

    if case_id:
        query = query.filter(Alert.case_id == case_id)
    if severity:
        query = query.filter(Alert.severity == severity)
    if review_status:
        query = query.filter(Alert.review_status == review_status)
    if search:
        term = f"%{search}%"
        query = query.filter(
            (Alert.alert_uid.ilike(term))
            | (Alert.detection_rule.ilike(term))
            | (Alert.explanation.ilike(term))
        )

    pagination = query.order_by(Alert.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    return jsonify(
        {
            "success": True,
            "items": [a.to_dict() for a in pagination.items],
            "total": pagination.total,
            "page": pagination.page,
            "per_page": pagination.per_page,
            "pages": pagination.pages,
        }
    )


@alert_bp.patch("/alerts/<int:alert_id>/review")
@require_permission("alert:review")
def review_alert(alert_id: int):
    user = get_current_user()
    alert = Alert.query.get_or_404(alert_id)
    if not user_can_access_case(user, alert.case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied."}), 403

    try:
        payload = AlertReviewSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    alert.review_status = payload.review_status
    if payload.investigation_notes is not None:
        alert.investigation_notes = payload.investigation_notes
    alert.reviewed_by_id = user.id
    alert.reviewed_at = utcnow()
    db.session.commit()

    record_audit_log(
        user.id,
        "ALERT_REVIEWED",
        "ALERT",
        resource_id=alert.alert_uid,
        details={"review_status": alert.review_status},
    )
    return jsonify({"success": True, "alert": alert.to_dict()})


@alert_bp.get("/ioc-rules")
@require_permission("alert:read")
def list_ioc_rules():
    rules = IOCRule.query.order_by(IOCRule.created_at.desc()).all()
    return jsonify({"success": True, "items": [r.to_dict() for r in rules]})


@alert_bp.post("/ioc-rules")
@require_permission("ioc:manage")
def create_ioc_rule():
    user = get_current_user()
    try:
        payload = IOCRuleCreateSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    if IOCRule.query.filter_by(name=payload.name).first():
        return jsonify({"success": False, "error": "Conflict", "message": "Rule name already exists."}), 409

    rule = IOCRule(
        name=payload.name,
        rule_type=payload.rule_type,
        pattern=payload.pattern,
        severity=payload.severity,
        description=payload.description,
        is_active=True,
        created_by_id=user.id,
    )
    db.session.add(rule)
    db.session.commit()

    record_audit_log(
        user.id,
        "IOC_RULE_CREATED",
        "IOC_RULE",
        resource_id=rule.id,
        details={"name": rule.name, "rule_type": rule.rule_type},
    )
    return jsonify({"success": True, "rule": rule.to_dict()}), 201


@alert_bp.patch("/ioc-rules/<int:rule_id>/toggle")
@require_permission("ioc:manage")
def toggle_ioc_rule(rule_id: int):
    user = get_current_user()
    rule = IOCRule.query.get_or_404(rule_id)
    rule.is_active = not rule.is_active
    db.session.commit()
    record_audit_log(
        user.id,
        "IOC_RULE_TOGGLED",
        "IOC_RULE",
        resource_id=rule.id,
        details={"is_active": rule.is_active},
    )
    return jsonify({"success": True, "rule": rule.to_dict()})
