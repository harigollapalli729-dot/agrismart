import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = path.resolve('../docs/diagrams');
fs.mkdirSync(OUT_DIR, { recursive: true });

const DIAGRAMS = {
  '01_system_architecture': `flowchart TB
    subgraph Client["Presentation Tier (Browser)"]
      UI["React 19 + TypeScript + Vite SPA"]
      Charts["Recharts + Tailwind CSS + EN/TE i18n"]
      PDFClient["jsPDF Report Exporter"]
    end
    subgraph API["Application Tier (Go 1.27 + Gin)"]
      GW["CORS + Rate Limiter + Logger"]
      AuthMW["JWT Auth + RBAC Middleware"]
      Handlers["Modular REST Handlers (/api/v1/*)"]
      RecEngine["Rule-Based Crop Suitability Engine"]
      WeatherSvc["Weather Service + Cache"]
    end
    subgraph Data["Data & External Tier"]
      Neon[("Neon PostgreSQL (24 Tables, pgxpool)")]
      OpenMeteo["Open-Meteo Live Weather API"]
      Storage["Local /uploads File Store"]
    end
    UI --> GW --> AuthMW --> Handlers
    Handlers --> RecEngine --> Neon
    Handlers --> WeatherSvc --> OpenMeteo
    WeatherSvc --> Neon
    Handlers --> Neon
    Handlers --> Storage`,

  '02_block_diagram': `flowchart LR
    Farmer["Farmer User"] --> Auth["Authentication & RBAC"]
    Admin["Administrator"] --> Auth
    Auth --> Land["Land & Soil Module"]
    Auth --> Crop["Crop Lifecycle Module"]
    Auth --> Rec["Rule-Based Recommendation"]
    Auth --> Weather["Weather Monitoring"]
    Auth --> Irr["Irrigation Scheduler"]
    Auth --> Fin["Expense, Harvest & Income"]
    Auth --> Market["Market Prices & Schemes"]
    Auth --> Rep["CSV & PDF Reports"]
    Land & Crop & Rec & Weather & Irr & Fin & Market & Rep --> DB[("Neon PostgreSQL")]`,

  '03_dfd_level_0': `flowchart LR
    F["Farmer"] -- "Field, Crop, Irrigation, Expense Inputs" --> P0(("0.0 AgriSmart System"))
    P0 -- "Dashboards, Crop Advisory, Weather, Reports" --> F
    A["Administrator"] -- "Rules, Market Prices, Schemes, Announcements" --> P0
    P0 -- "System Analytics, Audit Logs" --> A
    W["Open-Meteo API"] -- "Live 7-Day Forecast JSON" --> P0
    P0 -- "Coordinates (Lat, Lon)" --> W`,

  '04_dfd_level_1': `flowchart TB
    F["Farmer"] --> P1(("1.0 Auth & Profile"))
    F --> P2(("2.0 Land & Crop Mgmt"))
    F --> P3(("3.0 Crop Recommendation"))
    F --> P4(("4.0 Weather & Irrigation"))
    F --> P5(("5.0 Finance & Reports"))
    A["Admin"] --> P6(("6.0 Admin Governance"))
    P1 --> D1[("users, farmer_profiles")]
    P2 --> D2[("agricultural_fields, crop_cycles")]
    P3 --> D3[("crop_recommendation_rules")]
    P4 --> D4[("weather_records, irrigation_schedules")]
    P5 --> D5[("expenses, income_records, harvests")]
    P6 --> D6[("market_prices, government_schemes, audit_logs")]`,

  '05_dfd_level_2': `flowchart LR
    Farmer["Farmer Input: Soil, pH, Temp, Rain, Humidity, Season, Water"] --> V(("3.1 Validate Parameters"))
    V --> FetchRules(("3.2 Load Active DB Rules"))
    DBRules[("crop_recommendation_rules")] --> FetchRules
    FetchRules --> Score(("3.3 Compute Weighted Scores"))
    Score --> Rank(("3.4 Rank Crops & Build Explanations"))
    Rank --> Save(("3.5 Store History"))
    Save --> RecHist[("crop_recommendations")]
    Rank --> Out["JSON Ranked Suitability Report"]`,

  '06_er_diagram': `erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o| FARMER_PROFILES : has
    USERS ||--o{ FARMS : owns
    FARMS ||--o{ AGRICULTURAL_FIELDS : contains
    AGRICULTURAL_FIELDS ||--o{ SOIL_RECORDS : tested_by
    AGRICULTURAL_FIELDS ||--o{ CROP_CYCLES : hosts
    CROP_MASTER ||--o{ CROP_CYCLES : defines
    CROP_MASTER ||--o{ CROP_RECOMMENDATION_RULES : configures
    USERS ||--o{ CROP_RECOMMENDATIONS : requests
    CROP_CYCLES ||--o{ CROP_HEALTH_RECORDS : monitors
    AGRICULTURAL_FIELDS ||--o{ IRRIGATION_SCHEDULES : schedules
    IRRIGATION_SCHEDULES ||--o{ IRRIGATION_LOGS : logs
    CROP_CYCLES ||--o{ EXPENSES : incurs
    CROP_CYCLES ||--o{ HARVEST_RECORDS : yields
    HARVEST_RECORDS ||--o{ INCOME_RECORDS : sells
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : records`,

  '07_use_case_diagram': `flowchart LR
    Farmer(["Farmer Actor"])
    Admin(["Admin Actor"])
    Farmer --> UC1["Register & Sign In"]
    Farmer --> UC2["Manage Fields & Soil Tests"]
    Farmer --> UC3["Track Crop Growth Timeline"]
    Farmer --> UC4["Get Rule-Based Crop Advisory"]
    Farmer --> UC5["Monitor Weather & Irrigation"]
    Farmer --> UC6["Record Expenses, Harvests & Profit"]
    Farmer --> UC7["Export CSV & PDF Reports"]
    Admin --> UC8["Manage Farmer Accounts"]
    Admin --> UC9["Tune Recommendation Rules"]
    Admin --> UC10["Manage Market Prices & Schemes"]
    Admin --> UC11["Publish Announcements & View Audit Logs"]`,

  '08_class_diagram': `classDiagram
    class AppHandler {
      +pgxpool.Pool DB
      +string JWTSecret
      +Register(c)
      +Login(c)
      +FarmerDashboard(c)
      +RunRecommendation(c)
      +GetWeather(c)
    }
    class RecommendationRule {
      +int64 ID
      +string CropName
      +float64 PHMin
      +float64 PHMax
      +float64 TempMin
      +float64 TempMax
      +EvaluateCropRules()
    }
    class WeatherService {
      +FetchWeather(location, lat, lon)
      +BuildAgriAdvisories()
    }
    class AuthMiddleware {
      +GenerateToken()
      +AuthRequired()
      +RequireRole()
    }
    AppHandler --> RecommendationRule : evaluates
    AppHandler --> WeatherService : invokes
    AppHandler --> AuthMiddleware : protected by`,

  '09_sequence_diagram': `sequenceDiagram
    actor Farmer
    participant UI as React Frontend
    participant API as Go/Gin API
    participant DB as Neon PostgreSQL
    participant OM as Open-Meteo API
    Farmer->>UI: Open Weather & Dashboard
    UI->>API: GET /api/v1/dashboard/farmer (Bearer JWT)
    API->>API: Verify JWT & Role
    API->>DB: Query fields, cycles, expenses, income
    DB-->>API: Aggregated KPIs
    API->>DB: Check weather_records cache (<30 min)
    alt Cache Expired
      API->>OM: GET /v1/forecast?latitude&longitude
      OM-->>API: 7-Day Weather JSON
      API->>DB: Insert weather_records
    end
    API-->>UI: Dashboard + Weather JSON
    UI-->>Farmer: Render Charts & Cards`,

  '10_activity_diagram': `flowchart TD
    Start(["Start"]) --> Login["Authenticate with JWT"]
    Login --> Role{"User Role?"}
    Role -- "Farmer" --> FMenu["Open Farmer Dashboard"]
    FMenu --> Op1["Add/Edit Fields & Soil Tests"]
    FMenu --> Op2["Manage Crop Cycles & Irrigation"]
    FMenu --> Op3["Run Crop Suitability Check"]
    FMenu --> Op4["Log Expenses & Harvest Sales"]
    Op4 --> Profit["Auto-Compute Net Profit"]
    Profit --> Export["Export CSV / PDF Report"]
    Role -- "Admin" --> AMenu["Open Admin Portal"]
    AMenu --> AOp["Manage Farmers, Rules, Prices, Schemes"]
    Export --> EndNode(["End"])
    AOp --> EndNode`,

  '11_crop_recommendation_flowchart': `flowchart TD
    A(["Input: Soil, pH, Temp, Rain, Humidity, Season, Water"]) --> B["Load Active Rules from crop_recommendation_rules"]
    B --> C{"For Each Crop Rule"}
    C --> D["Score Soil Match (Weight 25)"]
    D --> E["Score pH Band Proximity (Weight 20)"]
    E --> F["Score Temp, Rain & Humidity (Weight 30)"]
    F --> G["Score Season & Water Match (Weight 25)"]
    G --> H["Normalize to 0-100 Score"]
    H --> I{"Score >= 82?"}
    I -- Yes --> J["Label: Highly Suitable"]
    I -- No --> K["Label: Suitable / Moderately Suitable / Not Recommended"]
    J & K --> L["Sort Descending & Persist to crop_recommendations"]
    L --> M(["Return Ranked Crops + Explanations"])`,

  '12_database_architecture': `flowchart TB
    subgraph AuthTables["Identity & Access (3)"]
      T1["roles"] --- T2["users"] --- T3["farmer_profiles"]
    end
    subgraph FarmTables["Land & Crops (8)"]
      T4["farms"] --- T5["agricultural_fields"] --- T6["soil_records"]
      T7["crop_master"] --- T8["crop_cycles"]
      T9["crop_recommendation_rules"] --- T10["crop_recommendations"] --- T11["crop_health_records"]
    end
    subgraph OpsTables["Water, Weather & Finance (8)"]
      T12["irrigation_schedules"] --- T13["irrigation_logs"]
      T14["weather_records"] --- T15["market_prices"]
      T16["expenses"] --- T17["harvest_records"] --- T18["income_records"] --- T19["uploaded_files"]
    end
    subgraph GovTables["Governance & Comms (5)"]
      T20["government_schemes"] --- T21["announcements"] --- T22["notifications"]
      T23["audit_logs"] --- T24["system_settings"]
    end`,

  '13_deployment_architecture': `flowchart LR
    Users["Farmers & Admins (Web/Mobile)"] --> CF["Cloudflare Tunnel / HTTPS Edge"]
    CF -- "/*" --> Vite["React Static Bundle (Vite Build / Nginx)"]
    CF -- "/api/* & /uploads/*" --> Gin["Go Gin API Server (:8080)"]
    Gin -- "TLS + pgxpool" --> Neon[("Neon Serverless PostgreSQL")]
    Gin -- "HTTPS" --> OpenMeteo["Open-Meteo Forecast API"]`,
};

async function run() {
  const mermaidPkgPath = path.resolve('./node_modules/mermaid/dist/mermaid.min.js');
  const mermaidJs = fs.readFileSync(mermaidPkgPath, 'utf-8');

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 }, deviceScaleFactor: 2 });

  for (const [name, code] of Object.entries(DIAGRAMS)) {
    fs.writeFileSync(path.join(OUT_DIR, `${name}.mmd`), code, 'utf-8');
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { margin: 0; padding: 28px; background: #ffffff; font-family: Inter, Segoe UI, sans-serif; display: inline-block; }
    .mermaid svg { max-width: 1280px; height: auto; }
  </style>
</head>
<body>
  <div class="mermaid" id="diag">${code.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
  <script>${mermaidJs}</script>
  <script>
    mermaid.initialize({
      startOnLoad: true,
      theme: 'base',
      themeVariables: {
        primaryColor: '#ecfdf5',
        primaryTextColor: '#064e3b',
        primaryBorderColor: '#15803d',
        lineColor: '#15803d',
        secondaryColor: '#fef3c7',
        tertiaryColor: '#f5f5f4',
        fontFamily: 'Inter, Segoe UI, sans-serif'
      }
    });
  </script>
</body>
</html>`;
    await page.setContent(html, { waitUntil: 'load' });
    await page.waitForSelector('svg', { timeout: 10000 });
    await page.waitForTimeout(200);
    const el = await page.$('#diag svg');
    if (el) {
      await el.screenshot({ path: path.join(OUT_DIR, `${name}.png`) });
      console.log(`Rendered ${name}.png`);
    }
  }

  await browser.close();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
