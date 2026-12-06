import io
import json
import hashlib
from app.models.user import User


def _register_and_login(client, username: str, email: str, password: str = "ForensicPass123!"):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "username": username,
            "full_name": f"{username} Investigator",
            "password": password,
        },
    )
    assert res.status_code == 201, res.get_json()
    return res.get_json()["access_token"], res.get_json()["user"]


def test_health_check(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.get_json()["database"] == "connected"


def test_auth_flow_and_lockout(client):
    token, user = _register_and_login(client, "admin_one", "admin1@dca.local")
    assert user["role"] == "ADMIN"

    # Second user gets INVESTIGATOR role
    _, inv_user = _register_and_login(client, "inv_one", "inv1@dca.local")
    assert inv_user["role"] == "INVESTIGATOR"

    # Brute force lockout after 5 failed attempts
    for _ in range(5):
        bad = client.post("/api/v1/auth/login", json={"identifier": "inv_one", "password": "wrong"})
        assert bad.status_code == 401

    locked = client.post("/api/v1/auth/login", json={"identifier": "inv_one", "password": "ForensicPass123!"})
    assert locked.status_code == 423


def test_case_management_and_access_control(client):
    # User 1 (ADMIN) creates User 2 (INVESTIGATOR) and User 3 (INVESTIGATOR)
    _register_and_login(client, "admin_root", "root@dca.local")
    token_a, _ = _register_and_login(client, "inv_alpha", "alpha@dca.local")
    token_b, user_b = _register_and_login(client, "inv_beta", "beta@dca.local")

    # Alpha creates a private case (collaboration_enabled=False)
    res = client.post(
        "/api/v1/cases",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"title": "Private Intrusion Case", "priority": "HIGH", "collaboration_enabled": False},
    )
    assert res.status_code == 201
    case_id = res.get_json()["case"]["id"]

    # Beta cannot access Alpha's case
    denied = client.get(f"/api/v1/cases/{case_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert denied.status_code == 403

    # Enable collaboration and assign Beta
    upd = client.patch(
        f"/api/v1/cases/{case_id}",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"collaboration_enabled": True, "status": "IN_PROGRESS"},
    )
    assert upd.status_code == 200
    assert upd.get_json()["case"]["status"] == "IN_PROGRESS"

    assign = client.post(
        f"/api/v1/cases/{case_id}/members",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"user_id": user_b["id"], "access_level": "INVESTIGATOR"},
    )
    assert assign.status_code == 200

    # Now Beta can access the case
    allowed = client.get(f"/api/v1/cases/{case_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert allowed.status_code == 200


def test_evidence_upload_hashing_duplicate_mismatch_and_integrity(client):
    token, _ = _register_and_login(client, "forensic_lead", "lead@dca.local")
    case_res = client.post(
        "/api/v1/cases",
        headers={"Authorization": f"Bearer {token}"},
        json={"title": "Malware Triage", "priority": "CRITICAL"},
    )
    case_id = case_res.get_json()["case"]["id"]

    # 1. Upload PNG bytes disguised with .pdf extension -> triggers extension_mismatch!
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    expected_hash = hashlib.sha256(png_bytes).hexdigest()

    up1 = client.post(
        "/api/v1/evidence/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "case_id": str(case_id),
            "custody_notes": "Collected from /tmp",
            "files": (io.BytesIO(png_bytes), "invoice.pdf"),
        },
        content_type="multipart/form-data",
    )
    assert up1.status_code == 201
    ev1 = up1.get_json()["items"][0]
    assert ev1["sha256_hash"] == expected_hash
    assert ev1["extension_mismatch"] is True
    assert ev1["is_duplicate"] is False
    assert ev1["analysis_status"] == "COMPLETED"

    # 2. Upload identical bytes again -> triggers is_duplicate!
    up2 = client.post(
        "/api/v1/evidence/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "case_id": str(case_id),
            "files": (io.BytesIO(png_bytes), "copy_image.png"),
        },
        content_type="multipart/form-data",
    )
    assert up2.status_code == 201
    ev2 = up2.get_json()["items"][0]
    assert ev2["is_duplicate"] is True
    assert ev2["duplicate_of_id"] == ev1["id"]

    # 3. Verify integrity endpoint
    ver = client.post(
        f"/api/v1/evidence/{ev1['id']}/verify",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert ver.status_code == 200
    assert ver.get_json()["verification"]["integrity_verified"] is True


def test_log_parsing_ioc_alerts_and_reports(client):
    token, _ = _register_and_login(client, "analyst_one", "analyst1@dca.local")
    case_res = client.post(
        "/api/v1/cases",
        headers={"Authorization": f"Bearer {token}"},
        json={"title": "SSH & Web Intrusion", "priority": "HIGH"},
    )
    case_id = case_res.get_json()["case"]["id"]

    # Upload syslog with valid lines, a malformed line, and IOC IP 198.51.100.42 + Failed password
    syslog_content = (
        "Dec  6 10:15:30 web-01 sshd[1234]: Failed password for invalid user admin from 198.51.100.42 port 5521\n"
        "THIS IS A MALFORMED GARBAGE LINE\n"
        "Dec  6 10:16:05 web-01 sudo: analyst : TTY=pts/0 ; USER=root ; COMMAND=/bin/bash\n"
    ).encode("utf-8")

    log_res = client.post(
        "/api/v1/logs/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "case_id": str(case_id),
            "log_format": "SYSLOG",
            "file": (io.BytesIO(syslog_content), "auth.log"),
        },
        content_type="multipart/form-data",
    )
    assert log_res.status_code == 201
    lf = log_res.get_json()["log_file"]
    assert lf["parsed_events"] == 2
    assert lf["malformed_lines"] == 1
    assert log_res.get_json()["alerts_created"] >= 2

    # Query timeline
    tl = client.get(
        "/api/v1/logs/timeline",
        headers={"Authorization": f"Bearer {token}"},
        query_string={"case_id": case_id},
    )
    assert tl.status_code == 200
    assert tl.get_json()["total"] == 2

    # Review an alert
    alerts = client.get(
        "/api/v1/alerts",
        headers={"Authorization": f"Bearer {token}"},
        query_string={"case_id": case_id},
    ).get_json()["items"]
    assert len(alerts) >= 2

    rev = client.patch(
        f"/api/v1/alerts/{alerts[0]['id']}/review",
        headers={"Authorization": f"Bearer {token}"},
        json={"review_status": "REVIEWED", "investigation_notes": "Confirmed test indicator."},
    )
    assert rev.status_code == 200
    assert rev.get_json()["alert"]["review_status"] == "REVIEWED"

    # Generate PDF, CSV, JSON reports
    for fmt in ("PDF", "CSV", "JSON"):
        rpt = client.post(
            "/api/v1/reports/generate",
            headers={"Authorization": f"Bearer {token}"},
            json={"case_id": case_id, "format": fmt},
        )
        assert rpt.status_code == 201
        rpt_id = rpt.get_json()["report"]["id"]
        dl = client.get(f"/api/v1/reports/{rpt_id}/download", headers={"Authorization": f"Bearer {token}"})
        assert dl.status_code == 200
        assert len(dl.data) > 0
