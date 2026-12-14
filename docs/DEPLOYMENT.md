# AgriSmart Deployment Guide

## 1. Environment Variables
Configure `.env` on the host machine (never commit `.env` to version control or expose secrets in the frontend):
- `DATABASE_URL`: Neon PostgreSQL pooled connection string with `?sslmode=require`
- `JWT_SECRET`: Strong random 64-character secret
- `ALLOWED_ORIGINS`: Comma-separated allowed frontend URLs
- `GIN_MODE=release`

## 2. Build & Run Native Go Backend + Vite Frontend
1. Build the Go API binary:
   ```bash
   cd backend
   go build -o agrismart-api ./cmd/server
   ./agrismart-api
   ```
2. Build and serve the React + Vite frontend bundle (`frontend/dist/`):
   ```bash
   cd frontend
   npm run build
   npm run preview -- --port 4173
   ```

## 3. Cloudflare Tunnel (`cloudflared`)
1. Install `cloudflared` and authenticate: `cloudflared tunnel login`
2. Create tunnel: `cloudflared tunnel create agrismart`
3. Configure `cloudflared-config.yml` with your tunnel ID and domain, pointing `/api/*` and `/uploads/*` to `http://localhost:8080` and `/*` to `http://localhost:4173`.
4. Run tunnel: `cloudflared tunnel --config cloudflared-config.yml run agrismart`
