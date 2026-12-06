from flask import request
from app.extensions import db
from app.models.audit import AuditLog


def record_audit_log(
    user_id: int | None,
    action: str,
    resource_type: str,
    resource_id: str | int | None = None,
    details: dict | None = None,
    status: str = "SUCCESS",
) -> None:
    """Persist an immutable audit log entry for forensic accountability."""
    ip_address = None
    user_agent = None
    try:
        ip_address = request.headers.get("X-Forwarded-For", request.remote_addr)
        user_agent = (request.user_agent.string or "")[:255]
    except RuntimeError:
        # Outside HTTP request context (e.g., Celery worker or CLI)
        pass

    entry = AuditLog(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else None,
        ip_address=ip_address,
        user_agent=user_agent,
        details=details or {},
        status=status,
    )
    db.session.add(entry)
    db.session.commit()
