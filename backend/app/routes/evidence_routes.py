import os
import uuid
from flask import Blueprint, request, jsonify, current_app, send_file
from app.extensions import db
from app.models.case import Case, CaseMember
from app.models.evidence import Evidence, EvidenceHash
from app.models.analysis import AnalysisJob, AnalysisResult
from app.middleware.auth import require_permission, get_current_user, user_can_access_case
from app.utils.security import (
    sanitize_filename,
    generate_storage_filename,
    safe_join_storage,
    extract_extension,
)
from app.utils.audit import record_audit_log
from app.services.evidence_service import run_evidence_analysis, verify_evidence_integrity

evidence_bp = Blueprint("evidence", __name__, url_prefix="/api/v1/evidence")


def _dispatch_analysis(evidence_id: int, job_id: int) -> None:
    if current_app.config.get("CELERY_TASK_ALWAYS_EAGER", True):
        run_evidence_analysis(evidence_id=evidence_id, job_id=job_id)
    else:
        from app.tasks.analysis_tasks import process_evidence_task
        process_evidence_task.delay(evidence_id, job_id)


@evidence_bp.get("")
@require_permission("evidence:read")
def list_evidence():
    user = get_current_user()
    page = max(1, request.args.get("page", 1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", 20, type=int)))
    case_id = request.args.get("case_id", type=int)
    status = (request.args.get("status") or "").strip().upper()
    search = (request.args.get("search") or "").strip()

    query = Evidence.query
    if not (user.role and user.role.name == "ADMIN"):
        member_case_ids = db.session.query(CaseMember.case_id).filter(CaseMember.user_id == user.id)
        accessible_ids = db.session.query(Case.id).filter(
            (Case.lead_investigator_id == user.id) | (Case.id.in_(member_case_ids))
        )
        query = query.filter(Evidence.case_id.in_(accessible_ids))

    if case_id:
        query = query.filter(Evidence.case_id == case_id)
    if status:
        query = query.filter(Evidence.analysis_status == status)
    if search:
        term = f"%{search}%"
        query = query.filter(
            (Evidence.original_filename.ilike(term))
            | (Evidence.evidence_uid.ilike(term))
            | (Evidence.sha256_hash.ilike(term))
        )

    pagination = query.order_by(Evidence.created_at.desc()).paginate(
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


@evidence_bp.post("/upload")
@require_permission("evidence:upload")
def upload_evidence():
    user = get_current_user()
    case_id = request.form.get("case_id", type=int)
    custody_notes = request.form.get("custody_notes")

    if not case_id:
        return jsonify({"success": False, "error": "Bad Request", "message": "case_id is required."}), 400

    case = Case.query.get(case_id)
    if not case:
        return jsonify({"success": False, "error": "Not Found", "message": "Case not found."}), 404
    if not user_can_access_case(user, case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied to this case."}), 403

    files = request.files.getlist("files") or request.files.getlist("file")
    if not files or all(f.filename == "" for f in files):
        return jsonify({"success": False, "error": "Bad Request", "message": "No files provided."}), 400

    uploaded_items = []
    storage_dir = current_app.config["EVIDENCE_STORAGE_PATH"]

    for file_obj in files:
        if not file_obj or not file_obj.filename:
            continue
        original_name = sanitize_filename(file_obj.filename)
        stored_name = generate_storage_filename(original_name)
        dest_path = safe_join_storage(storage_dir, stored_name)
        file_obj.save(dest_path)
        file_size = os.path.getsize(dest_path)

        evidence = Evidence(
            evidence_uid=f"EVD-{uuid.uuid4().hex[:8].upper()}",
            case_id=case.id,
            uploaded_by_id=user.id,
            original_filename=original_name,
            stored_filename=stored_name,
            storage_path=dest_path,
            file_size=file_size,
            file_extension=extract_extension(original_name),
            analysis_status="QUEUED",
            custody_notes=custody_notes,
        )
        db.session.add(evidence)
        db.session.flush()

        job = AnalysisJob(
            job_uid=f"JOB-{uuid.uuid4().hex[:10].upper()}",
            evidence_id=evidence.id,
            case_id=case.id,
            status="QUEUED",
        )
        db.session.add(job)
        db.session.commit()

        record_audit_log(
            user.id,
            "EVIDENCE_UPLOADED",
            "EVIDENCE",
            resource_id=evidence.evidence_uid,
            details={"case_id": case.id, "filename": original_name, "size": file_size},
        )

        _dispatch_analysis(evidence.id, job.id)
        db.session.refresh(evidence)
        uploaded_items.append(evidence.to_dict())

    return jsonify({"success": True, "items": uploaded_items}), 201


@evidence_bp.get("/<int:evidence_id>")
@require_permission("evidence:read")
def get_evidence_detail(evidence_id: int):
    user = get_current_user()
    evidence = Evidence.query.get_or_404(evidence_id)
    if not user_can_access_case(user, evidence.case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied."}), 403

    hashes = [h.to_dict() for h in evidence.hashes.order_by(EvidenceHash.created_at.desc()).all()]
    jobs = [j.to_dict() for j in evidence.analysis_jobs.order_by(AnalysisJob.created_at.desc()).all()]
    results = [r.to_dict() for r in evidence.analysis_results.order_by(AnalysisResult.created_at.desc()).all()]

    return jsonify(
        {
            "success": True,
            "evidence": evidence.to_dict(),
            "hashes": hashes,
            "jobs": jobs,
            "results": results,
        }
    )


@evidence_bp.post("/<int:evidence_id>/verify")
@require_permission("evidence:analyze")
def verify_integrity(evidence_id: int):
    user = get_current_user()
    evidence = Evidence.query.get_or_404(evidence_id)
    if not user_can_access_case(user, evidence.case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied."}), 403

    verification = verify_evidence_integrity(evidence.id, user.id)
    return jsonify({"success": True, "verification": verification})


@evidence_bp.post("/<int:evidence_id>/reanalyze")
@require_permission("evidence:analyze")
def reanalyze_evidence(evidence_id: int):
    user = get_current_user()
    evidence = Evidence.query.get_or_404(evidence_id)
    if not user_can_access_case(user, evidence.case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied."}), 403

    job = AnalysisJob(
        job_uid=f"JOB-{uuid.uuid4().hex[:10].upper()}",
        evidence_id=evidence.id,
        case_id=evidence.case_id,
        status="QUEUED",
    )
    db.session.add(job)
    db.session.commit()

    _dispatch_analysis(evidence.id, job.id)
    db.session.refresh(evidence)
    return jsonify({"success": True, "evidence": evidence.to_dict()})


@evidence_bp.get("/<int:evidence_id>/download")
@require_permission("evidence:read")
def download_evidence(evidence_id: int):
    user = get_current_user()
    evidence = Evidence.query.get_or_404(evidence_id)
    if not user_can_access_case(user, evidence.case):
        return jsonify({"success": False, "error": "Forbidden", "message": "Access denied."}), 403

    if not os.path.exists(evidence.storage_path):
        return jsonify({"success": False, "error": "Not Found", "message": "Stored file not found."}), 404

    record_audit_log(
        user.id,
        "EVIDENCE_DOWNLOADED",
        "EVIDENCE",
        resource_id=evidence.evidence_uid,
        details={"filename": evidence.original_filename},
    )
    return send_file(
        evidence.storage_path,
        as_attachment=True,
        download_name=evidence.original_filename,
        mimetype="application/octet-stream",
    )
