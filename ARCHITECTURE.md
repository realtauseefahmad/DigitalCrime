# System Architecture — Digital Crime Scene Analyzer (DCA)

## High-Level Design

- **Frontend SPA (`frontend/`)**: React 18 + TypeScript + Vite + Tailwind CSS, using TanStack Query for server state caching, React Hook Form + Zod for schema-validated forms, Lucide React for iconography, and Chart.js for telemetry visualizations.
- **Stateless REST API (`backend/app/routes/`)**: Modular Flask blueprints (`/api/v1/...`) protected by JWT access/refresh tokens (`Flask-JWT-Extended`), RBAC permission decorators, and `Flask-Limiter` rate limiting.
- **Forensic Services (`backend/app/services/`)**:
  - `evidence_service.py`: 64KB chunked SHA-256 hashing, magic-byte signature verification, duplicate detection, and integrity re-verification.
  - `log_parser_service.py`: Multi-format log parser with format auto-detection and fault-tolerant line parsing.
  - `ioc_service.py`: Explainable rule-based indicator engine.
  - `report_service.py`: ReportLab PDF, CSV, and JSON report generator.
- **Background Processing (`backend/app/tasks/`)**: Celery + Redis task queue for asynchronous evidence analysis in production (`CELERY_TASK_ALWAYS_EAGER=false`) with eager execution mode for local development and testing.
- **Persistence (`backend/app/models/`)**: SQLAlchemy 2.0 + Alembic migrations supporting PostgreSQL (with connection pooling) in production and SQLite in local dev/testing.
