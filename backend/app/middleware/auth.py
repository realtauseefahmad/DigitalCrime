from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from app.models.user import User
from app.models.case import Case, CaseMember
from app.utils.audit import record_audit_log


def get_current_user() -> User | None:
    identity = get_jwt_identity()
    if identity is None:
        return None
    return User.query.get(int(identity))


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user = get_current_user()
        if not user or not user.is_active:
            return (
                jsonify({"success": False, "error": "Unauthorized", "message": "Invalid or inactive user."}),
                401,
            )
        return fn(*args, **kwargs)

    return wrapper


def require_permission(permission_code: str):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user = get_current_user()
            if not user or not user.is_active:
                return (
                    jsonify({"success": False, "error": "Unauthorized", "message": "Invalid or inactive user."}),
                    401,
                )
            if not user.role or not user.role.has_permission(permission_code):
                record_audit_log(
                    user_id=user.id,
                    action="PERMISSION_DENIED",
                    resource_type="ENDPOINT",
                    details={"required_permission": permission_code},
                    status="DENIED",
                )
                return (
                    jsonify(
                        {
                            "success": False,
                            "error": "Forbidden",
                            "message": f"Missing required permission: {permission_code}",
                        }
                    ),
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def user_can_access_case(user: User, case: Case) -> bool:
    """Enforce least-privilege case access: Admin, Lead Investigator, or Case Member."""
    if user.role and user.role.name == "ADMIN":
        return True
    if case.lead_investigator_id == user.id:
        return True
    if case.collaboration_enabled:
        member = CaseMember.query.filter_by(case_id=case.id, user_id=user.id).first()
        if member is not None:
            return True
    return False
