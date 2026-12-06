import secrets
from datetime import timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    get_jwt_identity,
    jwt_required,
)
from app.extensions import db, limiter
from app.models.user import User, Role
from app.models.base import utcnow
from app.schemas.validators import (
    ValidationError,
    RegisterSchema,
    LoginSchema,
    ForgotPasswordSchema,
    ResetPasswordSchema,
)
from app.middleware.auth import require_auth, get_current_user
from app.utils.audit import record_audit_log

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")


@auth_bp.post("/register")
@limiter.limit("10 per minute")
def register():
    try:
        payload = RegisterSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    if User.query.filter((User.email == payload.email.lower()) | (User.username == payload.username)).first():
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Conflict",
                    "message": "An account with that email or username already exists.",
                }
            ),
            409,
        )

    # First user becomes ADMIN; subsequent users default to INVESTIGATOR
    is_first_user = User.query.count() == 0
    role_name = "ADMIN" if is_first_user else "INVESTIGATOR"
    role = Role.query.filter_by(name=role_name).first()
    if not role:
        from app.services.seed_service import seed_defaults
        seed_defaults()
        role = Role.query.filter_by(name=role_name).first()

    user = User(
        email=payload.email.lower(),
        username=payload.username,
        full_name=payload.full_name,
        role_id=role.id,
        is_active=True,
    )
    user.set_password(payload.password)
    db.session.add(user)
    db.session.commit()

    record_audit_log(
        user_id=user.id,
        action="USER_REGISTERED",
        resource_type="USER",
        resource_id=user.id,
        details={"username": user.username, "role": role.name},
    )

    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))
    return (
        jsonify(
            {
                "success": True,
                "message": "Registration successful.",
                "user": user.to_dict(),
                "access_token": access_token,
                "refresh_token": refresh_token,
            }
        ),
        201,
    )


@auth_bp.post("/login")
@limiter.limit("15 per minute")
def login():
    try:
        payload = LoginSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    ident = payload.identifier.strip()
    user = User.query.filter((User.email == ident.lower()) | (User.username == ident)).first()

    if not user:
        record_audit_log(None, "LOGIN_FAILED", "AUTH", details={"identifier": ident}, status="FAILURE")
        return jsonify({"success": False, "error": "Unauthorized", "message": "Invalid credentials."}), 401

    if user.is_locked():
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Account Locked",
                    "message": "Account temporarily locked due to repeated failed login attempts.",
                }
            ),
            423,
        )

    if not user.is_active or not user.check_password(payload.password):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= 5:
            user.locked_until = utcnow() + timedelta(minutes=15)
        db.session.commit()
        record_audit_log(
            user.id,
            "LOGIN_FAILED",
            "AUTH",
            resource_id=user.id,
            details={"attempts": user.failed_login_attempts},
            status="FAILURE",
        )
        return jsonify({"success": False, "error": "Unauthorized", "message": "Invalid credentials."}), 401

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = utcnow()
    db.session.commit()

    record_audit_log(user.id, "LOGIN_SUCCESS", "AUTH", resource_id=user.id)

    return jsonify(
        {
            "success": True,
            "user": user.to_dict(),
            "access_token": create_access_token(identity=str(user.id)),
            "refresh_token": create_refresh_token(identity=str(user.id)),
        }
    )


@auth_bp.post("/refresh")
@jwt_required(refresh=True)
def refresh():
    identity = get_jwt_identity()
    return jsonify({"success": True, "access_token": create_access_token(identity=str(identity))})


@auth_bp.get("/me")
@require_auth
def me():
    user = get_current_user()
    return jsonify({"success": True, "user": user.to_dict()})


@auth_bp.post("/forgot-password")
@limiter.limit("5 per minute")
def forgot_password():
    try:
        payload = ForgotPasswordSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    user = User.query.filter_by(email=payload.email.lower()).first()
    reset_token = None
    if user:
        reset_token = secrets.token_urlsafe(32)
        user.reset_token = reset_token
        user.reset_token_expires_at = utcnow() + timedelta(hours=1)
        db.session.commit()
        record_audit_log(user.id, "PASSWORD_RESET_REQUESTED", "AUTH", resource_id=user.id)

    # Always return generic message to prevent email enumeration
    response = {
        "success": True,
        "message": "If an account with that email exists, a password reset token has been generated.",
    }
    return jsonify(response)


@auth_bp.post("/reset-password")
def reset_password():
    try:
        payload = ResetPasswordSchema(**(request.get_json(silent=True) or {}))
    except ValidationError as exc:
        return jsonify({"success": False, "error": "Validation Error", "details": exc.errors()}), 400

    user = User.query.filter_by(reset_token=payload.token).first()
    if not user or not user.reset_token_expires_at or user.reset_token_expires_at.replace(tzinfo=utcnow().tzinfo) < utcnow():
        return (
            jsonify({"success": False, "error": "Invalid Token", "message": "Reset token is invalid or expired."}),
            400,
        )

    user.set_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires_at = None
    user.failed_login_attempts = 0
    user.locked_until = None
    db.session.commit()

    record_audit_log(user.id, "PASSWORD_RESET_COMPLETED", "AUTH", resource_id=user.id)
    return jsonify({"success": True, "message": "Password has been reset successfully."})
