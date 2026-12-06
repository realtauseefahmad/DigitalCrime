import os
from celery import Celery
from app.services.evidence_service import run_evidence_analysis

celery_app = Celery(
    "dca_tasks",
    broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"),
    backend=os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/1"),
)


@celery_app.task(bind=True, max_retries=3, default_retry_delay=5)
def process_evidence_task(self, evidence_id: int, job_id: int):
    """Background Celery task to process uploaded evidence."""
    from app import create_app

    flask_app = create_app()
    with flask_app.app_context():
        try:
            return run_evidence_analysis(evidence_id=evidence_id, job_id=job_id)
        except Exception as exc:
            raise self.retry(exc=exc)
