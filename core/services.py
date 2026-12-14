import json
import logging
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

import bcrypt
import requests
from django.conf import settings
from django.db import connection

from .db import execute, fetch_all, fetch_one, fetch_scalar

logger = logging.getLogger(__name__)

DISEASE_LIBRARY = [
    {
        'id': 'paddy-blast',
        'crop': 'Paddy',
        'condition_name': 'Rice Blast (Magnaporthe oryzae)',
        'category': 'Fungal',
        'typical_symptoms': 'Spindle-shaped grey-centered lesions with brown margins on leaves and neck nodes.',
        'preventive_guidance': 'Avoid excess nitrogen, maintain proper water levels, use resistant varieties, and consult local KVK agronomist for targeted fungicide.',
        'consult_expert': True,
    },
    {
        'id': 'paddy-zinc',
        'crop': 'Paddy',
        'condition_name': 'Zinc / Nitrogen Deficiency',
        'category': 'Nutrient',
        'typical_symptoms': 'Rusty brown spots or uniform yellowing starting on older or border leaf tips.',
        'preventive_guidance': 'Apply foliar zinc sulphate (0.5%) and verify soil test card recommendations.',
        'consult_expert': False,
    },
    {
        'id': 'cotton-whitefly',
        'crop': 'Cotton',
        'condition_name': 'Sucking Pest Stress (Whitefly / Jassids)',
        'category': 'Insect Pest',
        'typical_symptoms': 'Leaf curling, sticky honeydew, yellowing margins, visible tiny white insects under leaves.',
        'preventive_guidance': 'Deploy yellow sticky traps, apply neem oil (1500 ppm) early, and consult an agricultural officer if population crosses ETL.',
        'consult_expert': True,
    },
    {
        'id': 'tomato-blight',
        'crop': 'Tomato',
        'condition_name': 'Early / Late Blight',
        'category': 'Fungal',
        'typical_symptoms': 'Concentric dark brown rings on lower leaves or water-soaked patches during high humidity.',
        'preventive_guidance': 'Improve canopy airflow, use drip irrigation instead of overhead watering, remove infected foliage, and seek agronomist advice.',
        'consult_expert': True,
    },
    {
        'id': 'chilli-thrips',
        'crop': 'Chilli',
        'condition_name': 'Chilli Leaf Curl (Thrips & Mites)',
        'category': 'Pest / Viral Vector',
        'typical_symptoms': 'Upward or downward leaf curling, elongated petioles, stunted shoots.',
        'preventive_guidance': 'Install blue sticky traps, maintain field sanitation, and consult horticulture extension officer.',
        'consult_expert': True,
    },
    {
        'id': 'groundnut-tikka',
        'crop': 'Groundnut',
        'condition_name': 'Tikka Leaf Spot',
        'category': 'Fungal',
        'typical_symptoms': 'Circular dark brown to black spots surrounded by yellow halos on leaflets.',
        'preventive_guidance': 'Practice crop rotation, remove volunteer plants, and consult local agricultural officer for spray timing.',
        'consult_expert': True,
    },
]

_schema_checked = False


def ensure_schema_and_seed() -> None:
    """Idempotently ensure the 24 PostgreSQL tables and seed data exist."""
    global _schema_checked
    if _schema_checked:
        return
    try:
        exists = fetch_scalar("SELECT to_regclass('public.roles')")
        if exists is None:
            sql_dir = Path(settings.BASE_DIR) / 'sql'
            for name in ('001_initial_schema.sql', '002_seed_data.sql'):
                sql_path = sql_dir / name
                if sql_path.exists():
                    with connection.cursor() as cursor:
                        cursor.execute(sql_path.read_text(encoding='utf-8'))
            if settings.AUTO_SEED:
                seed_demo_accounts()
        _schema_checked = True
    except Exception as exc:
        logger.warning('Schema check skipped/failed: %s', exc)


def seed_demo_accounts() -> None:
    """Create initial farmer and admin demo accounts if absent."""
    accounts = [
        ('admin@agrismart.in', 'admin', 'System Administrator', '9800000001', 'Admin@123', 'en'),
        ('ravi.farmer@agrismart.in', 'farmer', 'Ravi Kumar Reddy', '9848011223', 'Farmer@123', 'en'),
        ('lakshmi.farmer@agrismart.in', 'farmer', 'Lakshmi Narayana', '9848044556', 'Farmer@123', 'te'),
    ]
    for email, role_name, full_name, phone, raw_pw, lang in accounts:
        existing = fetch_scalar('SELECT id FROM users WHERE email = %s', [email])
        if existing:
            continue
        role_id = fetch_scalar('SELECT id FROM roles WHERE name = %s', [role_name])
        if not role_id:
            continue
        pw_hash = bcrypt.hashpw(raw_pw.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        uid = fetch_scalar(
            """
            INSERT INTO users (role_id, full_name, email, phone, password_hash, preferred_language)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id
            """,
            [role_id, full_name, email, phone, pw_hash, lang],
        )
        if role_name == 'farmer' and uid:
            execute(
                """
                INSERT INTO farmer_profiles (user_id, village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude)
                VALUES (%s, 'Narsampet', 'Narsampet', 'Warangal', 'Telangana', 10, 'Paddy, Cotton', 'Irrigated & Rainfed', 17.9281, 79.8944)
                ON CONFLICT (user_id) DO NOTHING
                """,
                [uid],
            )


def record_audit(
    user_id: Optional[int],
    user_email: str,
    user_role: str,
    action: str,
    entity_type: str,
    entity_id: str,
    details: str,
    ip_address: str,
) -> None:
    try:
        execute(
            """
            INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details, ip_address)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [user_id, user_email, user_role, action, entity_type, str(entity_id), details, ip_address],
        )
    except Exception:
        pass


def create_notification(user_id: int, notif_type: str, title: str, message: str, link: str = '') -> None:
    try:
        execute(
            """
            INSERT INTO notifications (user_id, type, title, message, link)
            VALUES (%s, %s, %s, %s, %s)
            """,
            [user_id, notif_type, title, message, link],
        )
    except Exception:
        pass


def _range_score(val: float, min_v: float, max_v: float, tolerance: float) -> float:
    if min_v <= val <= max_v:
        return 1.0
    dist = (min_v - val) if val < min_v else (val - max_v)
    if tolerance <= 0:
        return 0.0
    return max(0.0, 1.0 - (dist / tolerance))


def _contains_csv_item(csv_str: str, target: str) -> bool:
    target_norm = target.strip().lower()
    return any(part.strip().lower() == target_norm for part in (csv_str or '').split(','))


def evaluate_crop_rules(params: dict[str, Any], rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Deterministic weighted rule-based suitability evaluation."""
    soil_type = str(params['soil_type'])
    soil_ph = float(params['soil_ph'])
    temp_c = float(params['temperature_c'])
    rainfall_mm = float(params['rainfall_mm'])
    humidity_pct = float(params['humidity_pct'])
    season = str(params['season'])
    water_avail = str(params['water_availability'])

    results = []
    for r in rules:
        if not r.get('is_active', True):
            continue

        w_soil = int(r['weight_soil'])
        w_ph = int(r['weight_ph'])
        w_climate = int(r['weight_climate'])
        w_sw = int(r['weight_season_water'])
        total_weight = float(w_soil + w_ph + w_climate + w_sw) or 100.0

        matched: list[str] = []
        limiting: list[str] = []

        # 1. Soil type
        if _contains_csv_item(r['soil_types'], soil_type):
            soil_ratio = 1.0
            matched.append(f"Soil type ({soil_type}) matches preferred soils ({r['soil_types']})")
        else:
            soil_ratio = 0.25
            limiting.append(f"Preferred soils are {r['soil_types']} (provided: {soil_type})")
        soil_points = soil_ratio * w_soil

        # 2. Soil pH
        ph_min, ph_max = float(r['ph_min']), float(r['ph_max'])
        ph_ratio = _range_score(soil_ph, ph_min, ph_max, 1.5)
        if ph_min <= soil_ph <= ph_max:
            matched.append(f"Soil pH {soil_ph:.1f} is within optimal range {ph_min:.1f}-{ph_max:.1f}")
        else:
            limiting.append(f"Soil pH {soil_ph:.1f} is outside optimal {ph_min:.1f}-{ph_max:.1f}")
        ph_points = ph_ratio * w_ph

        # 3. Climate
        t_min, t_max = float(r['temp_min']), float(r['temp_max'])
        r_min, r_max = float(r['rainfall_min']), float(r['rainfall_max'])
        h_min, h_max = float(r['humidity_min']), float(r['humidity_max'])
        temp_ratio = _range_score(temp_c, t_min, t_max, 8.0)
        rain_ratio = _range_score(rainfall_mm, r_min, r_max, 450.0)
        hum_ratio = _range_score(humidity_pct, h_min, h_max, 25.0)
        climate_ratio = temp_ratio * 0.4 + rain_ratio * 0.4 + hum_ratio * 0.2
        climate_points = climate_ratio * w_climate

        if temp_ratio >= 0.85:
            matched.append(f"Temperature {temp_c:.1f} C fits {t_min:.0f}-{t_max:.0f} C band")
        else:
            limiting.append(f"Temperature {temp_c:.1f} C deviates from {t_min:.0f}-{t_max:.0f} C")
        if rain_ratio >= 0.85:
            matched.append(f"Rainfall {rainfall_mm:.0f} mm aligns with {r_min:.0f}-{r_max:.0f} mm requirement")
        else:
            limiting.append(f"Rainfall {rainfall_mm:.0f} mm differs from {r_min:.0f}-{r_max:.0f} mm optimal range")

        # 4. Season + Water availability
        season_match = _contains_csv_item(r['seasons'], season)
        water_match = _contains_csv_item(r['water_availability_levels'], water_avail)
        if season_match and water_match:
            sw_ratio = 1.0
            matched.append(f"{season} season and {water_avail} water availability match rule criteria")
        elif season_match:
            sw_ratio = 0.55
            matched.append(f"{season} season is compatible")
            limiting.append(f"Water availability ({water_avail}) is sub-optimal; expected {r['water_availability_levels']}")
        elif water_match:
            sw_ratio = 0.45
            limiting.append(f"{season} season is outside typical {r['seasons']} window")
        else:
            sw_ratio = 0.15
            limiting.append(f"Both season ({season}) and water ({water_avail}) deviate from rule ({r['seasons']} / {r['water_availability_levels']})")
        sw_points = sw_ratio * w_sw

        raw_score = ((soil_points + ph_points + climate_points + sw_points) / total_weight) * 100.0
        score = round(raw_score, 1)

        if score >= 82:
            suitability = 'Highly Suitable'
        elif score >= 65:
            suitability = 'Suitable'
        elif score >= 48:
            suitability = 'Moderately Suitable'
        else:
            suitability = 'Not Recommended'

        results.append({
            'crop_name': r['crop_name'],
            'score': score,
            'suitability': suitability,
            'matched_factors': matched,
            'limiting_factors': limiting,
            'explanation': f"Rule-based score {score:.1f}/100 ({suitability}). Matched {len(matched)} rule criteria; {len(limiting)} limiting factors.",
            'growing_requirements': r['growing_requirements'],
            'method_label': 'Rule-Based Suitability Engine (Deterministic - Non-ML)',
        })

    results.sort(key=lambda item: item['score'], reverse=True)
    return results


def _wmo_condition(code: int) -> str:
    if code == 0:
        return 'Clear Sky'
    if 1 <= code <= 3:
        return 'Partly Cloudy'
    if code in (45, 48):
        return 'Fog / Mist'
    if 51 <= code <= 57:
        return 'Drizzle'
    if 61 <= code <= 67:
        return 'Rain'
    if 71 <= code <= 77:
        return 'Snow'
    if 80 <= code <= 82:
        return 'Rain Showers'
    if code >= 95:
        return 'Thunderstorm'
    return 'Moderate Clouds'


def build_agri_advisories(
    temp: float, humidity: float, rain_prob: float, wind: float, forecast: list[dict[str, Any]]
) -> tuple[list[str], list[str]]:
    alerts: list[str] = []
    advisories: list[str] = []

    if temp >= 38:
        alerts.append(f"Heat stress alert: {temp:.1f} C detected - increase irrigation frequency for young seedlings.")
    elif temp <= 10:
        alerts.append(f"Low temperature alert: {temp:.1f} C - protect tender vegetable nurseries from cold stress.")
    if rain_prob >= 70:
        alerts.append(f"High rainfall probability ({rain_prob:.0f}%) - clear field drainage channels and postpone fertilizer top-dressing.")
    if wind >= 25:
        alerts.append(f"Strong wind advisory ({wind:.1f} km/h) - avoid foliar spraying and support tall banana/sugarcane crops.")
    if not alerts:
        alerts.append('No severe weather alerts active for your field coordinates.')

    if rain_prob >= 50:
        advisories.append('Consider skipping scheduled flood irrigation today if rainfall exceeds 10 mm.')
    else:
        advisories.append('Low rain probability - proceed with early-morning (05:30-08:30) or evening drip/furrow irrigation to reduce evaporation.')
    if humidity >= 78:
        advisories.append('High relative humidity increases fungal blight/blast risk - inspect lower leaves on Paddy, Tomato, and Chilli.')
    if wind < 15 and rain_prob < 40:
        advisories.append('Calm wind and dry conditions are favorable for targeted foliar nutrient or neem oil spraying.')

    rainy_days = sum(1 for d in forecast if float(d.get('rain_probability_pct', 0)) >= 60)
    if rainy_days >= 3:
        advisories.append(f"{rainy_days} of the next 7 days show >=60% rain probability - plan harvest & grain drying logistics accordingly.")

    return alerts, advisories


def _load_latest_weather_cache(location_name: str) -> Optional[dict[str, Any]]:
    row = fetch_one(
        """
        SELECT location_name, latitude, longitude, temperature_c, humidity_pct,
               rainfall_probability_pct, rainfall_mm, wind_speed_kmh, weather_condition,
               weather_code, forecast_json, alerts_json, advisories_json, source_provider, fetched_at
        FROM weather_records
        WHERE LOWER(location_name) = LOWER(%s)
        ORDER BY fetched_at DESC
        LIMIT 1
        """,
        [location_name],
    )
    if not row:
        return None
    for key in ('forecast_json', 'alerts_json', 'advisories_json'):
        val = row.get(key)
        if isinstance(val, str):
            try:
                row[key] = json.loads(val)
            except Exception:
                row[key] = []
    return {
        'location_name': row['location_name'],
        'latitude': float(row['latitude']),
        'longitude': float(row['longitude']),
        'temperature_c': float(row['temperature_c']),
        'humidity_pct': float(row['humidity_pct']),
        'rainfall_probability_pct': float(row['rainfall_probability_pct']),
        'rainfall_mm': float(row['rainfall_mm']),
        'wind_speed_kmh': float(row['wind_speed_kmh']),
        'weather_condition': row['weather_condition'],
        'weather_code': int(row['weather_code']),
        'forecast': row.get('forecast_json') or [],
        'alerts': row.get('alerts_json') or [],
        'advisories': row.get('advisories_json') or [],
        'source_provider': row['source_provider'],
        'fetched_at': row['fetched_at'],
        'is_fallback_cache': False,
        'fetch_error': '',
    }


def fetch_weather(location_name: str, lat: float, lon: float, force_refresh: bool = False) -> Optional[dict[str, Any]]:
    if not force_refresh:
        cached = _load_latest_weather_cache(location_name)
        if cached and cached.get('fetched_at'):
            fetched_at = cached['fetched_at']
            if fetched_at.tzinfo is None:
                fetched_at = fetched_at.replace(tzinfo=timezone.utc)
            if datetime.now(timezone.utc) - fetched_at < timedelta(minutes=30):
                return cached

    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={lat:.4f}&longitude={lon:.4f}"
        "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m"
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max"
        "&timezone=auto&forecast_days=7"
    )
    try:
        resp = requests.get(url, timeout=8)
        resp.raise_for_status()
        data = resp.json()
        current = data.get('current', {})
        daily = data.get('daily', {})
        dates = daily.get('time', [])
        forecast = []
        for i, dt in enumerate(dates):
            wcode = int((daily.get('weather_code') or [0])[i] if i < len(daily.get('weather_code', [])) else 0)
            forecast.append({
                'date': dt,
                'temp_max_c': float(daily.get('temperature_2m_max', [])[i]) if i < len(daily.get('temperature_2m_max', [])) else 0.0,
                'temp_min_c': float(daily.get('temperature_2m_min', [])[i]) if i < len(daily.get('temperature_2m_min', [])) else 0.0,
                'rainfall_mm': float(daily.get('precipitation_sum', [])[i]) if i < len(daily.get('precipitation_sum', [])) else 0.0,
                'rain_probability_pct': float(daily.get('precipitation_probability_max', [])[i]) if i < len(daily.get('precipitation_probability_max', [])) else 0.0,
                'wind_speed_max_kmh': float(daily.get('wind_speed_10m_max', [])[i]) if i < len(daily.get('wind_speed_10m_max', [])) else 0.0,
                'weather_code': wcode,
                'condition': _wmo_condition(wcode),
            })

        temp_c = float(current.get('temperature_2m', 0))
        hum_pct = float(current.get('relative_humidity_2m', 0))
        rain_mm = float(current.get('precipitation', 0))
        w_code = int(current.get('weather_code', 0))
        wind_kmh = float(current.get('wind_speed_10m', 0))
        rain_prob = float(forecast[0]['rain_probability_pct']) if forecast else 0.0
        alerts, advisories = build_agri_advisories(temp_c, hum_pct, rain_prob, wind_kmh, forecast)
        now_utc = datetime.now(timezone.utc)

        out = {
            'location_name': location_name,
            'latitude': lat,
            'longitude': lon,
            'temperature_c': temp_c,
            'humidity_pct': hum_pct,
            'rainfall_probability_pct': rain_prob,
            'rainfall_mm': rain_mm,
            'wind_speed_kmh': wind_kmh,
            'weather_condition': _wmo_condition(w_code),
            'weather_code': w_code,
            'forecast': forecast,
            'alerts': alerts,
            'advisories': advisories,
            'source_provider': 'Open-Meteo Live Weather API',
            'fetched_at': now_utc,
            'is_fallback_cache': False,
            'fetch_error': '',
        }

        try:
            execute(
                """
                INSERT INTO weather_records (
                    location_name, latitude, longitude, temperature_c, humidity_pct,
                    rainfall_probability_pct, rainfall_mm, wind_speed_kmh, weather_condition,
                    weather_code, forecast_json, alerts_json, advisories_json, source_provider, fetched_at
                ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s::jsonb,%s::jsonb,%s,%s)
                """,
                [
                    location_name, lat, lon, temp_c, hum_pct, rain_prob, rain_mm, wind_kmh,
                    out['weather_condition'], w_code, json.dumps(forecast), json.dumps(alerts),
                    json.dumps(advisories), out['source_provider'], now_utc,
                ],
            )
        except Exception:
            pass
        return out
    except Exception as exc:
        cached = _load_latest_weather_cache(location_name)
        if cached:
            cached['is_fallback_cache'] = True
            cached['fetch_error'] = f'Live weather API unavailable ({exc}); displaying last cached record.'
            return cached
        return None
