import os
import logging
from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException
from .config import CONFIG_MAP
from .extensions import db, migrate, jwt, cors, limiter


def configure_logging(app: Flask) -> None:
    """Configure structured logging for the application."""
    log_level = logging.DEBUG if app.debug else logging.INFO
    logging.basicConfig(
        level=log_level,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )


def register_error_handlers(app: Flask) -> None:
    """Register centralized JSON error handlers."""

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        return (
            jsonify(
                {
                    "success": False,
                    "error": err.name,
                    "message": err.description,
                }
            ),
            err.code,
        )

    @app.errorhandler(413)
    def handle_file_too_large(_err):
        max_mb = app.config.get("MAX_UPLOAD_SIZE_MB", 100)
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Payload Too Large",
                    "message": f"Uploaded file exceeds maximum allowed size of {max_mb} MB.",
                }
            ),
            413,
        )

    @app.errorhandler(Exception)
    def handle_unexpected_exception(err: Exception):
        app.logger.exception("Unhandled server exception: %s", err)
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Internal Server Error",
                    "message": "An unexpected internal error occurred.",
                }
            ),
            500,
        )


def create_app(config_name: str | None = None) -> Flask:
    """Application factory for Digital Crime Scene Analyzer."""
    env_name = config_name or os.getenv("FLASK_ENV", "development")
    config_cls = CONFIG_MAP.get(env_name, CONFIG_MAP["development"])

    app = Flask(__name__)
    app.config.from_object(config_cls)

    os.makedirs(app.config["EVIDENCE_STORAGE_PATH"], exist_ok=True)
    os.makedirs(app.config["REPORTS_STORAGE_PATH"], exist_ok=True)

    configure_logging(app)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    limiter.init_app(app)

    # Import models so SQLAlchemy/Alembic discovers all tables
    from . import models  # noqa: F401

    # Register blueprints
    from .routes import register_routes

    register_routes(app)
    register_error_handlers(app)

    @app.get("/api/v1/health")
    def health_check():
        try:
            db.session.execute(db.text("SELECT 1"))
            db_status = "connected"
        except Exception:
            db_status = "disconnected"
        return jsonify(
            {
                "success": True,
                "service": "Digital Crime Scene Analyzer API",
                "status": "healthy" if db_status == "connected" else "degraded",
                "database": db_status,
            }
        ), 200 if db_status == "connected" else 503

    return app
