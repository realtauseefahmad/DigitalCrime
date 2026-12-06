from datetime import datetime
from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.case import Case, CaseMember
from app.models.log import LogFile, TimelineEvent
from app.middleware.auth import require_permission, get_current_user, user_can_access_case
from app.services.log_parser_service import parse_and_store_log, SUPPORTED_LOG_FORMATS

log_bp = Blueprint("logs", __name__, url_prefix="/api/v1/logs")


@log_bp.get("/formats")
@require_permission("log:analyze")
def list_supported_formats():
    return jsonify({"success": True, "formats": SUPPORTED_LOG_FORMATS})


@log_bp.post("/upload")
@require_permission("log:analyze")
def upload_and_parse_log():
    user = get_current_user()
    case_id = request.form.get("case_id", type=int)
    evidence_id = request.form.get("evidence_id", type=int)
    log_format = (request.form.get("log_format") or "AUTO").upper()

    if not case_id:
        return jsonify({"success": False, "error": "Bad Request", "message": "case_id is required."}), 400
    case = Case.query.get_or_404(case_id)
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied to this case."}), 403

    file_obj = request.files.get("file")
    if not file_obj or not file_obj.filename:
        return jsonify({"success": False, "error": "Bad Request", "message": "Log file is required."}), 400

    raw_bytes = file_obj.read()
    raw_content = raw_bytes.decode("utf-8", errors="replace")

    result = parse_and_store_log(
        case_id=case.id,
        user_id=user.id,
        filename=file_obj.filename,
        raw_content=raw_content,
        requested_format=log_format,
        evidence_id=evidence_id,
    )
    return jsonify({"success": True, **result}), 201


@log_bp.get("/files")
@require_permission("case:read")
def list_log_files():
    user = get_current_user()
    case_id = request.args.get("case_id", type=int)

    query = LogFile.query
    if not (user.role and user.role.name == "ADMIN"):
        member_case_ids = db.session.query(CaseMember.case_id).filter(CaseMember.user_id == user.id)
        accessible_ids = db.session.query(Case.id).filter(
            (Case.lead_investigator_id == user.id) | (Case.id.in_(member_case_ids))
        )
        query = query.filter(LogFile.case_id.in_(accessible_ids))

    if case_id:
        query = query.filter(LogFile.case_id == case_id)

    items = [lf.to_dict() for lf in query.order_by(LogFile.created_at.desc()).limit(50).all()]
    return jsonify({"success": True, "items": items})


@log_bp.get("/timeline")
@require_permission("case:read")
def query_timeline():
    user = get_current_user()
    case_id = request.args.get("case_id", type=int)
    log_file_id = request.args.get("log_file_id", type=int)
    severity = (request.args.get("severity") or "").strip().upper()
    search = (request.args.get("search") or "").strip()
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    page = max(1, request.args.get("page", 1, type=int))
    per_page = min(200, max(1, request.args.get("per_page", 50, type=int)))

    query = TimelineEvent.query
    if not (user.role and user.role.name == "ADMIN"):
        member_case_ids = db.session.query(CaseMember.case_id).filter(CaseMember.user_id == user.id)
        accessible_ids = db.session.query(Case.id).filter(
            (Case.lead_investigator_id == user.id) | (Case.id.in_(member_case_ids))
        )
        query = query.filter(TimelineEvent.case_id.in_(accessible_ids))

    if case_id:
        query = query.filter(TimelineEvent.case_id == case_id)
    if log_file_id:
        query = query.filter(TimelineEvent.log_file_id == log_file_id)
    if severity:
        query = query.filter(TimelineEvent.severity == severity)
    if search:
        term = f"%{search}%"
        query = query.filter(
            (TimelineEvent.description.ilike(term))
            | (TimelineEvent.source.ilike(term))
            | (TimelineEvent.event_type.ilike(term))
        )
    if date_from:
        try:
            dt_from = datetime.fromisoformat(date_from.replace("Z", "+00:00"))
            query = query.filter(TimelineEvent.event_timestamp >= dt_from)
        except ValueError:
            pass
    if date_to:
        try:
            dt_to = datetime.fromisoformat(date_to.replace("Z", "+00:00"))
            query = query.filter(TimelineEvent.event_timestamp <= dt_to)
        except ValueError:
            pass

    pagination = query.order_by(TimelineEvent.event_timestamp.asc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    return jsonify(
        {
            "success": True,
            "items": [e.to_dict() for e in pagination.items],
            "total": pagination.total,
            "page": pagination.page,
            "per_page": pagination.per_page,
            "pages": pagination.pages,
        }
    )
