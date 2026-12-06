# Digital Crime Scene Analyzer (DCA)

**TRACE · TRIAGE · REPORT**

An enterprise-grade digital forensic investigation platform built with React, TypeScript, Tailwind CSS, Python Flask, SQLAlchemy, Celery, Redis, PostgreSQL, and ReportLab.

## Core Modules

1. **Case Management** — Create, edit, search, filter, sort, archive, and collaborate on forensic investigations with unique `DCA-YYYY-XXXXXX` case identifiers.
2. **Evidence Management & Analysis** — Drag-and-drop multi-file upload, isolated non-executable storage, chunked SHA-256 hashing (`hashlib`), magic-byte file type detection (`filetype`), extension mismatch alerts, duplicate hash detection, and chain-of-custody integrity verification.
3. **Log Analysis & Investigation Timeline** — Parse `SYSLOG`, `APACHE_ACCESS`, `JSON_LINES`, `CSV_LOG`, and `WINDOWS_EVENT_CSV` formats gracefully (malformed lines skipped safely) into a searchable, date-filterable chronological timeline.
4. **Suspicious Indicator Detection** — Configurable rule-based IOC detection (IP indicators, SHA-256 hashes, extension mismatches, filename regexes, log patterns) with analyst review workflow and investigation notes.
5. **Forensic Report Generation** — Export court-ready **PDF** (ReportLab), **CSV**, and **JSON** reports from live database records.

## Quick Start (Local Development)

### Backend
```bash
cd backend
.venv/Scripts/activate   # or source .venv/bin/activate on Linux/macOS
python run.py
```

### Frontend
```bash
cd frontend
npm run dev
```

### Docker Compose (Production Stack)
```bash
docker compose up --build
```
