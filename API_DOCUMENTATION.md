# API Documentation (`/api/v1`)

- `GET /api/v1/health` — Service & database health check
- `POST /api/v1/auth/register` — Register investigator (first user receives `ADMIN`)
- `POST /api/v1/auth/login` — Authenticate & issue JWT access/refresh tokens
- `POST /api/v1/auth/refresh` — Refresh access token
- `GET /api/v1/auth/me` — Current user profile & permissions
- `POST /api/v1/auth/forgot-password` / `POST /api/v1/auth/reset-password`
- `GET /api/v1/dashboard/stats` — Database-driven KPIs, charts, and recent activity
- `GET/POST /api/v1/cases`, `GET/PATCH /api/v1/cases/<id>`, `POST /api/v1/cases/<id>/archive`, `POST /api/v1/cases/<id>/members`, `GET /api/v1/cases/<id>/history`
- `GET /api/v1/evidence`, `POST /api/v1/evidence/upload`, `GET /api/v1/evidence/<id>`, `POST /api/v1/evidence/<id>/verify`, `POST /api/v1/evidence/<id>/reanalyze`, `GET /api/v1/evidence/<id>/download`
- `GET /api/v1/logs/formats`, `POST /api/v1/logs/upload`, `GET /api/v1/logs/files`, `GET /api/v1/logs/timeline`
- `GET /api/v1/alerts`, `PATCH /api/v1/alerts/<id>/review`, `GET/POST /api/v1/ioc-rules`, `PATCH /api/v1/ioc-rules/<id>/toggle`
- `GET /api/v1/reports`, `POST /api/v1/reports/generate`, `GET /api/v1/reports/<id>/download`
- `GET /api/v1/users`, `GET /api/v1/roles`, `PATCH /api/v1/users/<id>`, `GET /api/v1/audit-logs`
