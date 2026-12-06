from flask import Flask
from .auth_routes import auth_bp
from .dashboard_routes import dashboard_bp
from .case_routes import case_bp
from .evidence_routes import evidence_bp
from .log_routes import log_bp
from .alert_routes import alert_bp
from .report_routes import report_bp
from .admin_routes import admin_bp


def register_routes(app: Flask) -> None:
    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(case_bp)
    app.register_blueprint(evidence_bp)
    app.register_blueprint(log_bp)
    app.register_blueprint(alert_bp)
    app.register_blueprint(report_bp)
    app.register_blueprint(admin_bp)
