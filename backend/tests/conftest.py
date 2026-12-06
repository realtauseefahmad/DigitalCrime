import os
import tempfile
import pytest
from app import create_app
from app.extensions import db
from app.services.seed_service import seed_defaults


@pytest.fixture()
def app():
    ev_dir = tempfile.mkdtemp(prefix="dca_test_ev_")
    rep_dir = tempfile.mkdtemp(prefix="dca_test_rep_")
    application = create_app("testing")
    application.config["EVIDENCE_STORAGE_PATH"] = ev_dir
    application.config["REPORTS_STORAGE_PATH"] = rep_dir

    with application.app_context():
        db.create_all()
        seed_defaults()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()
