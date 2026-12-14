# AgriSmart Deployment Guide (Django + HTML on Render)

## 1. Environment Variables
Configure environment variables on Render (or `.env` locally — never commit `.env`):
- `DATABASE_URL`: Neon PostgreSQL pooled connection string (`?sslmode=require`)
- `SECRET_KEY`: Strong random 64-character secret
- `DJANGO_DEBUG`: `False`
- `AUTO_SEED`: `true`

## 2. Deploy on Render (Single Web Service)
Because the Django project lives at the repository root (`manage.py`, `requirements.txt`, `Procfile`, `render.yaml`), leave **Root Directory** blank:
- **Language / Runtime**: `Python 3`
- **Build Command**:
  ```bash
  pip install -r requirements.txt && python manage.py collectstatic --noinput
  ```
- **Start Command**:
  ```bash
  gunicorn agrismart_project.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120
  ```
- **Health Check Path**: `/api/v1/health/`
