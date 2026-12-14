# AgriSmart – Smart Agriculture Management & Crop Advisory System

AgriSmart is a full-stack smart agriculture management web application built with **React + TypeScript + Vite + Tailwind CSS + Recharts**, **Go (Gin Framework)**, and **Neon PostgreSQL**. It supports bilingual **English & Telugu** interfaces, light/dark modes, JWT + Role-Based Access Control (Farmer & Admin), live **Open-Meteo** weather monitoring with cached database fallback, a transparent deterministic **rule-based crop recommendation engine**, irrigation scheduling, crop health reference tracking, market price monitoring, farm expense/revenue/net-profit accounting, government schemes, notifications, and CSV/PDF report exports.

## Architecture Overview

- **Frontend (`frontend/`)**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Recharts, Lucide Icons, jsPDF + jspdf-autotable.
- **Backend (`backend/`)**: Go 1.27, Gin, pgxpool (`pgx/v5`), bcrypt, JWT (`golang-jwt/v5`), token-bucket rate limiter, structured JSON logger, audit logging.
- **Database (`backend/migrations/`)**: 24-table Neon PostgreSQL relational schema with indexes, foreign keys, check constraints, and idempotent seed data.
- **Weather Integration**: Open-Meteo Forecast API with 30-minute DB caching in `weather_records` and graceful fallback to the last cached record if the external API is unreachable.

## Quick Start

### 1. Environment Configuration
Copy `.env.example` to `.env` and set your Neon PostgreSQL `DATABASE_URL` and strong `JWT_SECRET`:
```bash
cp .env.example .env
```

### 2. Run Database Migrations & Seed Data
```bash
cd backend
go run ./cmd/migrate
```

### 3. Start Backend API (`:8080`)
```bash
cd backend
go run ./cmd/server
```

### 4. Start Frontend Dev Server (`:5173`)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Sample Demo Credentials (Initial Demonstration Accounts)

| Role | Email | Password |
| --- | --- | --- |
| Farmer (English) | `ravi.farmer@agrismart.in` | `Farmer@123` |
| Farmer (Telugu) | `lakshmi.farmer@agrismart.in` | `Farmer@123` |
| Administrator | `admin@agrismart.in` | `Admin@123` |

## Testing

```bash
cd backend
go test -v ./...

cd ../frontend
npm run build
```

## Project Deliverables

- `AgriSmart_Project_Documentation.pdf` — 40-page A4 academic & engineering documentation with architecture diagrams and live application screenshots.
- `AgriSmart_Project_Presentation.pptx` — 15-slide widescreen presentation with diagrams, charts, and screenshots.
- `docs/API_DOCUMENTATION.md` — Full REST API specification.
- `docs/DEPLOYMENT.md` — Cloudflare Tunnel & Docker deployment guide.
- `docs/TESTING_REPORT.md` — Executed test results and verification log.
