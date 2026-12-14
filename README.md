# AgriSmart – Smart Agriculture Management & Crop Advisory System

AgriSmart is a full-stack smart agriculture management web application built with **Python (Django 6)**, **Server-Rendered HTML + Tailwind CSS + Chart.js**, and **Neon PostgreSQL**. It supports bilingual **English & Telugu** interfaces, light/dark modes, session-based Role-Based Access Control (Farmer & Admin) with `bcrypt` password hashing, live **Open-Meteo** weather monitoring with 30-minute cached database fallback, a deterministic **rule-based crop recommendation engine**, irrigation scheduling, crop health reference tracking, market price monitoring, farm expense/revenue/net-profit accounting, government schemes, notifications, and CSV/PDF report exports.

## Architecture Overview

- **Web Framework (`agrismart_project/`, `core/`)**: Django 6, WSGI (`gunicorn`), WhiteNoise static file serving, parameterized PostgreSQL queries via `psycopg` (`dj-database-url`).
- **Frontend (`templates/`, `static/`)**: Server-rendered Django HTML templates with Tailwind CSS, Chart.js analytics, bilingual English/Telugu dictionary (`core/i18n.py`), and Light/Dark mode.
- **Database (`sql/`)**: 24-table Neon PostgreSQL relational schema with indexes, foreign keys, check constraints, and idempotent seed data (`sql/001_initial_schema.sql`, `sql/002_seed_data.sql`).
- **Weather Integration**: Open-Meteo Forecast API with 30-minute DB caching in `weather_records` and graceful fallback to the last cached record if unreachable.

## Quick Start (Local Development)

1. Configure `.env` (copy `.env.example` to `.env` and set `DATABASE_URL` and `SECRET_KEY`).
2. Create a virtual environment and install dependencies:
   ```bash
   python -m venv .venv
   # Windows: .venv\Scripts\activate
   # Linux/Mac: source .venv/bin/activate
   pip install -r requirements.txt
   ```
3. Run tests and start the server:
   ```bash
   python manage.py test
   python manage.py runserver 8000
   ```
4. Open `http://127.0.0.1:8000/`.

## Sample Demo Credentials

| Role | Email | Password |
| --- | --- | --- |
| Farmer (English) | `ravi.farmer@agrismart.in` | `Farmer@123` |
| Farmer (Telugu) | `lakshmi.farmer@agrismart.in` | `Farmer@123` |
| Administrator | `admin@agrismart.in` | `Admin@123` |

## Render Deployment

- **Language / Runtime**: `Python 3` (leave **Root Directory** empty)
- **Build Command**: `pip install -r requirements.txt && python manage.py collectstatic --noinput`
- **Start Command**: `gunicorn agrismart_project.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120`
- **Health Check Path**: `/api/v1/health/`
- **Environment Variables**: `DATABASE_URL`, `SECRET_KEY`, `DJANGO_DEBUG=False`
