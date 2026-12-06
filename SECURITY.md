# Security Architecture — Digital Crime Scene Analyzer

1. **Authentication & Brute-Force Protection**: Passwords hashed with `bcrypt` (cost 12). Accounts lock for 15 minutes after 5 failed login attempts. Auth endpoints are rate-limited via `Flask-Limiter`.
2. **Authorization & Least Privilege**: Every endpoint enforces JWT verification and granular RBAC permissions (`require_permission`). Case and evidence endpoints enforce `user_can_access_case()` to prevent cross-case unauthorized access.
3. **Evidence Isolation**: Uploaded files are never executed. Filenames are sanitized (`werkzeug.utils.secure_filename`), stored under UUID-randomized `.evd` filenames, and validated with `safe_join_storage()` to block path traversal.
4. **Input & Upload Validation**: Marshmallow schemas validate all JSON payloads; `MAX_CONTENT_LENGTH` caps upload size; SQLAlchemy parameterized queries prevent SQL injection.
5. **Immutable Audit Trail**: All logins, case mutations, evidence uploads, integrity checks, downloads, alert reviews, and report exports are recorded in `audit_logs`.
