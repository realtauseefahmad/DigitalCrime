from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.user import User, Role
from app.models.audit import AuditLog
from app.middleware.auth import require_permission, get_current_user
from app.utils.audit import record_audit_log

admin_bp = Blueprint("admin", __name__, url_prefix="/api/v1")


@admin_bp.get("/users")
@require_permission("case:read")
def list_users():
    """List users (all authenticated investigators can see basic roster for case assignment; admins see full details)."""
    users = User.query.order_by(User.created_at.desc()).all()
    return jsonify({"success": True, "items": [u.to_dict() for u in users]})


@admin_bp.get("/roles")
@require_permission("user:manage")
def list_roles():
    roles = Role.query.all()
    return jsonify(
        {
            "success": True,
            "items": [
                {"id": r.id, "name": r.name, "description": r.description} for r in roles
            ],
        }
    )


@admin_bp.patch("/users/<int:user_id>")
@require_permission("user:manage")
def update_user(user_id: int):
    admin_user = get_current_user()
    target = User.query.get_or_404(user_id)
    data = request.get_json(silent=True) or {}

    if "role" in data:
        role = Role.query.filter_by(name=str(data["role"]).upper()).first()
        if not role:
            return jsonify({"success": False, "error": "Bad Request", "message": "Invalid role."}), 400
        target.role_id = role.id

    if "is_active" in data:
        if target.id == admin_user.id and not data["is_active"]:
            return (
                jsonify({"success": False, "error": "Bad Request", "message": "Cannot deactivate yourself."}),
                400,
            )
        target.is_active = bool(data["is_active"])

    db.session.commit()
    record_audit_log(
        admin_user.id,
        "USER_UPDATED",
        "USER",
        resource_id=target.id,
        details={"role": target.role.name, "is_active": target.is_active},
    )
    return jsonify({"success": True, "user": target.to_dict()})


@admin_bp.get("/audit-logs")
@require_permission("audit:read")
def list_audit_logs():
    page = max(1, request.args.get("page", 1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", 30, type=int)))
    action = (request.args.get("action") or "").strip()
    resource_type = (request.args.get("resource_type") or "").strip()

    query = AuditLog.query
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action}%"))
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type.upper())

    pagination = query.order_by(AuditLog.created_at.desc()).paginate(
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
