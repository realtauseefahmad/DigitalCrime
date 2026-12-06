import os
from flask import Blueprint, request, jsonify, current_app, send_file
from app.extensions import db
from app.models.case import Case, CaseMember
from app.models.report import Report
from app.middleware.auth import require_permission, get_current_user, user_can_access_case
from app.services.report_service import generate_case_report

report_bp = Blueprint("reports", __name__, url_prefix="/api/v1/reports")


@report_bp.get("")
@require_permission("report:generate")
def list_reports():
    user = get_current_user()
    case_id = request.args.get("case_id", type=int)

    query = Report.query
    if not (user.role and user.role.name == "ADMIN"):
        member_case_ids = db.session.query(CaseMember.case_id).filter(CaseMember.user_id == user.id)
        accessible_ids = db.session.query(Case.id).filter(
            (Case.lead_investigator_id == user.id) | (Case.id.in_(member_case_ids))
        )
        query = query.filter(Report.case_id.in_(accessible_ids))

    if case_id:
        query = query.filter(Report.case_id == case_id)

    reports = [r.to_dict() for r in query.order_by(Report.created_at.desc()).limit(100).all()]
    return jsonify({"success": True, "items": reports})


@report_bp.post("/generate")
@require_permission("report:generate")
def create_report():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    case_id = data.get("case_id")
    report_format = (data.get("format") or "PDF").upper()
    title = data.get("title")

    if not case_id:
        return jsonify({"success": False, "error": "Bad Request", "message": "case_id is required."}), 400

    case = Case.query.get_or_404(int(case_id))
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied."}), 403

    try:
        report = generate_case_report(
            case_id=case.id,
            user_id=user.id,
            investigator_name=user.full_name,
            report_format=report_format,
            reports_dir=current_app.config["REPORTS_STORAGE_PATH"],
            title=title,
        )
    except ValueError as exc:
        return jsonify({"success": False, "error": "Bad Request", "message": str(exc)}), 400

    return jsonify({"success": True, "report": report.to_dict()}), 201


@report_bp.get("/<int:report_id>/download")
@require_permission("report:generate")
def download_report(report_id: int):
    user = get_current_user()
    report = Report.query.get_or_404(report_id)
    if not user_can_access_case(user, report.case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied."}), 403

    if not os.path.exists(report.file_path):
        return jsonify({"success": False, "error": "Not Found", "message": "Report file missing."}), 404

    mime_map = {
        "PDF": "application/pdf",
        "CSV": "text/csv",
        "JSON": "application/json",
    }
    return send_file(
        report.file_path,
        as_attachment=True,
        download_name=f"{report.report_uid}.{report.report_format.lower()}",
        mimetype=mime_map.get(report.report_format, "application/octet-stream"),
    )
