# Database Schema

All entities inherit `TimestampMixin` (`created_at`, `updated_at`) and enforce foreign-key referential integrity and indexes:

- `users`, `roles`, `permissions`, `role_permissions`: RBAC authentication and account lockout state (`failed_login_attempts`, `locked_until`).
- `cases`, `case_members`: Investigation cases (`case_number`, `status`, `priority`, `collaboration_enabled`) and investigator assignments.
- `evidence`, `evidence_hashes`: Ingested artifacts (`evidence_uid`, `sha256_hash`, `mime_type`, `detected_file_type`, `is_duplicate`, `extension_mismatch`, `analysis_status`) and chain-of-custody verification records.
- `analysis_jobs`, `analysis_results`: Background job tracking (`QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`) and structured metadata findings.
- `log_files`, `timeline_events`: Parsed log metadata and indexed chronological events.
- `ioc_rules`, `alerts`: Configurable detection rules and analyst-reviewed investigative leads.
- `reports`: Generated PDF/CSV/JSON report metadata and summary snapshots.
- `audit_logs`: Immutable ledger of user, case, evidence, and security actions.
