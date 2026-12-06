import os
from app import create_app
from app.extensions import db
from app.services.seed_service import seed_defaults

app = create_app(os.getenv("FLASK_ENV", "development"))

with app.app_context():
    db.create_all()
    seed_defaults()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=app.debug)
