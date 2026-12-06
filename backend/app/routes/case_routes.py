import uuid
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.case import Case, CaseMember
from app.models.user import User
from app.models.audit import AuditLog
from app.schemas.validators import ValidationError, CaseCreateSchema, CaseUpdateSchema
from app.middleware.auth import require_permission, get_current_user, user_can_access_case
from app.utils.audit import record_audit_log

case_bp = Blueprint("cases", __name__, url_prefix="/api/v1/cases")


def _generate_case_number() -> str:
    year = datetime.now(timezone.utc).year
    suffix = uuid.uuid4().hex[:6].upper()
    return f"DCA-{year}-{suffix}"


@case_bp.get("")
@require_permission("case:read")
def list_cases():
    user = get_current_user()
    page = max(1, request.args.get("page", 1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", 20, type=int)))
    search = (request.args.get("search") or "").strip()
    status = (request.args.get("status") or "").strip().upper()
    priority = (request.args.get("priority") or "").strip().upper()
    include_archived = request.args.get("include_archived", "false").lower() == "true"
    sort_by = request.args.get("sort_by", "updated_at")
    sort_dir = request.args.get("sort_dir", "desc")

    query = Case.query
    if not (user.role and user.role.name == "ADMIN"):
        member_case_ids = db.session.query(CaseMember.case_id).filter(CaseMember.user_id == user.id)
        query = query.filter((Case.lead_investigator_id == user.id) | (Case.id.in_(member_case_ids)))

    if not include_archived:
        query = query.filter(Case.is_archived.is_(False))
    if status:
        query = query.filter(Case.status == status)
    if priority:
        query = query.filter(Case.priority == priority)
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            (Case.title.ilike(like_term))
            | (Case.case_number.ilike(like_term))
            | (Case.description.ilike(like_term))
        )

    sort_col = getattr(Case, sort_by, Case.updated_at)
    query = query.order_by(sort_col.asc() if sort_dir == "asc" else sort_col.desc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    return jsonify(
        {
            "success": True,
            "items": [c.to_dict(include_stats=True) for c in pagination.items],
            "total": pagination.total,
            "page": pagination.page,
            "per_page": pagination.per_page,
            "pages": pagination.pages,
        }
    )


@case_bp.post("")
@require_permission("case:create")
def create_case():
    user = get_current_user()
    try:
        payload = CaseCreateSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    case = Case(
        case_number=_generate_case_number(),
        title=payload.title,
        description=payload.description,
        priority=payload.priority,
        status="OPEN",
        lead_investigator_id=user.id,
        collaboration_enabled=payload.collaboration_enabled,
    )
    db.session.add(case)
    db.session.flush()

    db.session.add(CaseMember(case_id=case.id, user_id=user.id, access_level="LEAD"))
    db.session.commit()

    record_audit_log(
        user.id,
        "CASE_CREATED",
        "CASE",
        resource_id=case.case_number,
        details={"title": case.title, "priority": case.priority},
    )
    return jsonify({"success": True, "case": case.to_dict(include_stats=True)}), 201


@case_bp.get("/<int:case_id>")
@require_permission("case:read")
def get_case(case_id: int):
    user = get_current_user()
    case = Case.query.get_or_404(case_id)
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied to this case."}), 403
    return jsonify({"success": True, "case": case.to_dict(include_stats=True)})


@case_bp.patch("/<int:case_id>")
@require_permission("case:update")
def update_case(case_id: int):
    user = get_current_user()
    case = Case.query.get_or_404(case_id)
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied to this case."}), 403

    try:
        payload = CaseUpdateSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    changes = {}
    for field in ("title", "description", "status", "priority", "collaboration_enabled", "is_archived"):
        val = getattr(payload, field)
        if val is not None:
            setattr(case, field, val)
            changes[field] = val

    if case.is_archived and case.status != "ARCHIVED":
        case.status = "ARCHIVED"

    db.session.commit()
    record_audit_log(user.id, "CASE_UPDATED", "CASE", resource_id=case.case_number, details=changes)
    return jsonify({"success": True, "case": case.to_dict(include_stats=True)})


@case_bp.post("/<int:case_id>/archive")
@require_permission("case:archive")
def archive_case(case_id: int):
    user = get_current_user()
    case = Case.query.get_or_404(case_id)
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied to this case."}), 403

    case.is_archived = True
    case.status = "ARCHIVED"
    db.session.commit()
    record_audit_log(user.id, "CASE_ARCHIVED", "CASE", resource_id=case.case_number)
    return jsonify({"success": True, "case": case.to_dict(include_stats=True)})


@case_bp.post("/<int:case_id>/members")
@require_permission("case:update")
def add_case_member(case_id: int):
    user = get_current_user()
    case = Case.query.get_or_404(case_id)
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied to this case."}), 403

    data = request.get_json(silent=True) or {}
    target_user_id = data.get("user_id")
    access_level = (data.get("access_level") or "INVESTIGATOR").upper()
    if access_level not in ("LEAD", "INVESTIGATOR", "REVIEWER"):
        return jsonify({"success": False, "error": "Bad Request", "message": "Invalid access_level."}), 400

    target_user = User.query.get(target_user_id)
    if not target_user:
        return jsonify({"success": False, "error": "Not Found", "message": "User not found."}), 404

    existing = CaseMember.query.filter_by(case_id=case.id, user_id=target_user.id).first()
    if existing:
        existing.access_level = access_level
    else:
        db.session.add(CaseMember(case_id=case.id, user_id=target_user.id, access_level=access_level))
    db.session.commit()

    record_audit_log(
        user.id,
        "CASE_MEMBER_ASSIGNED",
        "CASE",
        resource_id=case.case_number,
        details={"assigned_user": target_user.username, "access_level": access_level},
    )
    return jsonify({"success": True, "case": case.to_dict(include_stats=True)})


@case_bp.get("/<int:case_id>/history")
@require_permission("case:read")
def get_case_history(case_id: int):
    user = get_current_user()
    case = Case.query.get_or_404(case_id)
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied to this case."}), 403

    logs = (
        AuditLog.query.filter(AuditLog.resource_id == case.case_number)
        .order_by(AuditLog.created_at.desc())
        .limit(50)
        .all()
    )
    return jsonify({"success": True, "items": [l.to_dict() for l in logs]})
