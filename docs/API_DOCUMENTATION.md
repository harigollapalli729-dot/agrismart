# AgriSmart REST API Documentation

Base URL: `/api/v1`  
Authentication: `Authorization: Bearer <JWT_TOKEN>`

## Public Endpoints
- `GET /health` — Service & Neon PostgreSQL health status
- `GET /public/overview` — Supported crops catalog & summary counts
- `GET /public/crops` — Active crop master list
- `GET /public/schemes` — Active government schemes
- `GET /public/market-prices` — Published market price benchmarks
- `POST /auth/register` — Register a new farmer account
- `POST /auth/login` — Authenticate farmer or admin and receive JWT

## Authenticated Endpoints (Farmer & Admin)
- `GET /auth/me` — Current user profile & farm coordinates
- `PUT /auth/profile` — Update user profile, coordinates, and language (`en` / `te`)
- `POST /uploads` — Upload crop/symptom image (`multipart/form-data`, field `file`)
- `GET /weather?location=...&lat=...&lon=...&refresh=true` — Open-Meteo live 7-day forecast + cached fallback
- `GET /crops/master` — Full crop catalog
- `GET /market-prices?search=...&crop=...` — Market prices + historical trends
- `GET /schemes?status=Active&search=...` — Government schemes
- `GET /notifications` — User notifications & published announcements
- `PUT /notifications/:id/read` — Mark notification read
- `PUT /notifications/read-all` — Mark all notifications read
- `GET /reports/:type?format=json|csv` — Types: `crop_production`, `expenses`, `revenue`, `profit_loss`, `land_utilization`, `irrigation`, `harvest`, `seasonal_performance`

## Farmer Operational Endpoints (`farmer` or `admin`)
- `GET /dashboard/farmer` — KPIs, upcoming irrigations, expense breakdown, harvest stats, activities, weather
- `GET|POST /fields`, `PUT|DELETE /fields/:id` — Agricultural fields CRUD
- `GET|POST /soil-records` — Soil lab test records
- `GET|POST /crop-cycles`, `PUT|DELETE /crop-cycles/:id` — Crop cultivation cycles & growth stages
- `POST /recommendations/evaluate` — Run deterministic rule-based crop suitability scoring
- `GET /recommendations/history`, `GET /recommendations/rules` — Recommendation history & active rules
- `GET /irrigation`, `POST /irrigation/schedules`, `POST /irrigation/schedules/:id/complete`, `DELETE /irrigation/schedules/:id`
- `GET|POST /crop-health`, `DELETE /crop-health/:id` — Crop health records & curated disease reference library
- `GET /finance/overview`, `POST|DELETE /expenses`, `POST|DELETE /income`, `POST /harvests`

## Administrator Endpoints (`admin` role required; returns `403 Forbidden` for `farmer`)
- `GET /admin/dashboard` — System-wide analytics, crop distribution, recent audit logs
- `GET /admin/farmers`, `PATCH /admin/farmers/:id/status` — Manage farmer accounts
- `POST /admin/crops` — Create/update crop master records
- `PUT /admin/recommendations/rules/:id` — Tune crop recommendation thresholds & weights
- `POST /admin/market-prices`, `PUT|DELETE /admin/market-prices/:id` — Manage market prices
- `POST /admin/schemes`, `PUT /admin/schemes/:id`, `POST /admin/schemes/:id/archive`, `DELETE /admin/schemes/:id`
- `POST /admin/announcements`, `DELETE /admin/announcements/:id` — Publish & broadcast announcements
- `GET /admin/settings`, `PUT /admin/settings` — Manage system settings
- `GET /admin/audit-logs` — Inspect system activity logs
