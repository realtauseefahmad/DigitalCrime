from app.extensions import db
from app.models.user import Role, Permission, User
from app.models.ioc import IOCRule

DEFAULT_PERMISSIONS = [
    ("case:create", "Create new investigation cases"),
    ("case:read", "View assigned investigation cases"),
    ("case:update", "Update investigation cases"),
    ("case:archive", "Archive investigation cases"),
    ("evidence:upload", "Upload digital evidence"),
    ("evidence:read", "View and download digital evidence"),
    ("evidence:analyze", "Trigger and verify evidence analysis"),
    ("log:analyze", "Upload and parse system logs"),
    ("alert:read", "View suspicious indicator alerts"),
    ("alert:review", "Review and annotate suspicious indicator alerts"),
    ("ioc:manage", "Create and manage IOC detection rules"),
    ("report:generate", "Generate and export forensic reports"),
    ("audit:read", "View system audit logs"),
    ("user:manage", "Manage user accounts and roles"),
]

ROLE_PERMISSIONS_MAP = {
    "ADMIN": [p[0] for p in DEFAULT_PERMISSIONS],
    "LEAD_INVESTIGATOR": [
        "case:create", "case:read", "case:update", "case:archive",
        "evidence:upload", "evidence:read", "evidence:analyze",
        "log:analyze", "alert:read", "alert:review", "ioc:manage", "report:generate",
    ],
    "INVESTIGATOR": [
        "case:create", "case:read", "case:update",
        "evidence:upload", "evidence:read", "evidence:analyze",
        "log:analyze", "alert:read", "alert:review", "report:generate",
    ],
    "REVIEWER": [
        "case:read", "evidence:read", "alert:read", "alert:review", "report:generate",
    ],
}

DEFAULT_IOC_RULES = [
    {
        "name": "Known Test Malicious IPv4 (198.51.100.42)",
        "rule_type": "IP_INDICATOR",
        "pattern": "198.51.100.42",
        "severity": "HIGH",
        "description": "RFC 5737 TEST-NET-2 indicator IP used to flag simulated C2 traffic in logs.",
    },
    {
        "name": "Known Test Malicious IPv4 (203.0.113.99)",
        "rule_type": "IP_INDICATOR",
        "pattern": "203.0.113.99",
        "severity": "CRITICAL",
        "description": "RFC 5737 TEST-NET-3 indicator IP associated with simulated exfiltration.",
    },
    {
        "name": "EICAR Test Signature SHA-256",
        "rule_type": "FILE_HASH",
        "pattern": "275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f",
        "severity": "CRITICAL",
        "description": "Standard EICAR anti-malware test file SHA-256 hash.",
    },
    {
        "name": "File Extension & Magic Mismatch",
        "rule_type": "EXTENSION_MISMATCH",
        "pattern": "MISMATCH",
        "severity": "HIGH",
        "description": "Flags evidence files whose declared extension differs from their detected file signature.",
    },
    {
        "name": "Suspicious Double Extension or Payload Name",
        "rule_type": "FILENAME_PATTERN",
        "pattern": r"(?i)(\.pdf\.exe|\.docx\.exe|mimikatz|ransom|payload|backdoor)",
        "severity": "HIGH",
        "description": "Detects filenames matching common masquerading or forensic test artifact patterns.",
    },
    {
        "name": "Repeated Failed Authentication Burst",
        "rule_type": "LOG_PATTERN",
        "pattern": r"(?i)(failed password|authentication failure|invalid user|4625|unauthorized)",
        "severity": "MEDIUM",
        "description": "Identifies failed authentication or unauthorized access attempts in parsed logs.",
    },
    {
        "name": "Privilege Escalation / Sudo Execution",
        "rule_type": "LOG_PATTERN",
        "pattern": r"(?i)(sudo:|privilege escalation|root shell|4672|uid=0)",
        "severity": "HIGH",
        "description": "Detects privilege escalation or administrative elevation events in system logs.",
    },
]


def seed_defaults() -> None:
    """Idempotently seed permissions, roles, and baseline IOC rules."""
    perm_objs: dict[str, Permission] = {}
    for code, desc in DEFAULT_PERMISSIONS:
        perm = Permission.query.filter_by(code=code).first()
        if not perm:
            perm = Permission(code=code, description=desc)
            db.session.add(perm)
        perm_objs[code] = perm
    db.session.flush()

    for role_name, perm_codes in ROLE_PERMISSIONS_MAP.items():
        role = Role.query.filter_by(name=role_name).first()
        if not role:
            role = Role(name=role_name, description=f"{role_name.replace('_', ' ').title()} Role")
            db.session.add(role)
        role.permissions = [perm_objs[c] for c in perm_codes if c in perm_objs]

    for rule_data in DEFAULT_IOC_RULES:
        existing = IOCRule.query.filter_by(name=rule_data["name"]).first()
        if not existing:
            db.session.add(IOCRule(**rule_data))

    db.session.commit()
