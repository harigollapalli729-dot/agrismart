import csv
import io
import json
from datetime import date

from django.contrib import messages
from django.http import HttpResponse
from django.shortcuts import redirect, render

from .auth import get_client_ip, role_required
from .db import execute, execute_returning_id, fetch_all, fetch_one, fetch_scalar
from .services import DISEASE_LIBRARY, evaluate_crop_rules, fetch_weather, record_audit
from .views_public import save_uploaded_image


def _to_float(val, default=0.0):
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _to_int(val, default=0):
    try:
        return int(float(val))
    except (TypeError, ValueError):
        return default


@role_required('farmer', 'admin')
def farmer_dashboard(request):
    uid = request.agrismart_user['id']
    field_row = fetch_one(
        'SELECT COALESCE(SUM(land_area_acres), 0) AS total_area, COUNT(*) AS cnt FROM agricultural_fields WHERE user_id=%s',
        [uid],
    )
    active_crops = fetch_scalar(
        "SELECT COUNT(*) FROM crop_cycles WHERE user_id=%s AND cultivation_status='Growing'", [uid], 0
    )
    total_expenses = float(fetch_scalar('SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE user_id=%s', [uid], 0) or 0)
    total_revenue = float(fetch_scalar('SELECT COALESCE(SUM(total_amount), 0) FROM income_records WHERE user_id=%s', [uid], 0) or 0)
    total_harvest = float(fetch_scalar('SELECT COALESCE(SUM(quantity_quintals), 0) FROM harvest_records WHERE user_id=%s', [uid], 0) or 0)

    upcoming_irrigation = fetch_all(
        """
        SELECT s.id, s.title, f.field_name, s.irrigation_method, s.scheduled_date::text AS scheduled_date,
               s.scheduled_time, s.planned_water_liters, s.status
        FROM irrigation_schedules s
        JOIN agricultural_fields f ON f.id = s.field_id
        WHERE s.user_id=%s AND s.status='Scheduled'
        ORDER BY s.scheduled_date ASC, s.scheduled_time ASC
        LIMIT 5
        """,
        [uid],
    )
    expense_breakdown = fetch_all(
        'SELECT category, COALESCE(SUM(amount), 0)::float AS amount FROM expenses WHERE user_id=%s GROUP BY category ORDER BY SUM(amount) DESC',
        [uid],
    )
    harvest_stats = fetch_all(
        'SELECT crop_name AS crop, COALESCE(SUM(quantity_quintals), 0)::float AS quantity_quintals FROM harvest_records WHERE user_id=%s GROUP BY crop_name',
        [uid],
    )
    recent_activities = fetch_all(
        """
        SELECT activity_type AS type, title, detail, occurred_at FROM (
            SELECT 'Crop' AS activity_type, crop_name || ' (' || growth_stage || ')' AS title,
                   'Field cycle status: ' || cultivation_status AS detail, created_at AS occurred_at
            FROM crop_cycles WHERE user_id=%s
            UNION ALL
            SELECT 'Irrigation' AS activity_type, irrigation_method || ' Irrigation' AS title,
                   ROUND(water_used_liters::numeric,0)::text || ' L applied' AS detail, irrigated_at AS occurred_at
            FROM irrigation_logs WHERE user_id=%s
            UNION ALL
            SELECT 'Expense' AS activity_type, title,
                   category || ' - INR ' || ROUND(amount::numeric,2)::text AS detail, created_at AS occurred_at
            FROM expenses WHERE user_id=%s
        ) t ORDER BY occurred_at DESC LIMIT 6
        """,
        [uid, uid, uid],
    )
    seasonal_crops = fetch_all(
        'SELECT name, category, season, duration_days, expected_yield_per_acre, yield_unit FROM crop_master WHERE is_active=TRUE ORDER BY id ASC LIMIT 4'
    )
    prof = fetch_one(
        "SELECT COALESCE(NULLIF(district,''),'Hyderabad') AS district, latitude, longitude FROM farmer_profiles WHERE user_id=%s",
        [uid],
    )
    district = prof['district'] if prof else 'Hyderabad'
    lat = float(prof['latitude']) if prof and prof['latitude'] else 17.3850
    lon = float(prof['longitude']) if prof and prof['longitude'] else 78.4867
    weather = fetch_weather(district, lat, lon, False)

    return render(request, 'farmer/dashboard.html', {
        'summary': {
            'total_land_acres': float(field_row['total_area']) if field_row else 0.0,
            'total_fields': int(field_row['cnt']) if field_row else 0,
            'active_crops': int(active_crops or 0),
            'upcoming_irrigations': len(upcoming_irrigation),
            'total_expenditure': total_expenses,
            'total_revenue': total_revenue,
            'estimated_profit': total_revenue - total_expenses,
            'total_harvest_quintals': total_harvest,
        },
        'upcoming_irrigation_list': upcoming_irrigation,
        'expense_breakdown_json': json.dumps(expense_breakdown),
        'harvest_stats_json': json.dumps(harvest_stats),
        'recent_activities': recent_activities,
        'seasonal_recommendations': seasonal_crops,
        'weather': weather,
    })


@role_required('farmer', 'admin')
def lands_view(request):
    uid = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'create_field':
            name = (request.POST.get('field_name') or '').strip()
            loc = (request.POST.get('location') or '').strip()
            area = _to_float(request.POST.get('land_area_acres'))
            soil = (request.POST.get('soil_type') or '').strip()
            irr = (request.POST.get('irrigation_source') or '').strip()
            status = request.POST.get('cultivation_status') or 'Active'
            own = request.POST.get('ownership_type') or 'Owned'
            prev = (request.POST.get('previous_crop_history') or '').strip()
            if len(name) < 2 or len(loc) < 2 or area <= 0 or not soil or not irr:
                messages.error(request, 'Please provide valid field name, location, positive area, soil type, and irrigation source.')
            else:
                fid = execute_returning_id(
                    """
                    INSERT INTO agricultural_fields (
                        user_id, field_name, location, land_area_acres, soil_type,
                        irrigation_source, cultivation_status, previous_crop_history, ownership_type, latitude, longitude
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,17.3850,78.4867) RETURNING id
                    """,
                    [uid, name, loc, area, soil, irr, status, prev, own],
                )
                record_audit(uid, request.agrismart_user['email'], request.agrismart_user['role'], 'CREATE_FIELD', 'agricultural_fields', str(fid), f'Added field {name}', get_client_ip(request))
                messages.success(request, 'Field added successfully.')
        elif action == 'update_field':
            fid = _to_int(request.POST.get('field_id'))
            name = (request.POST.get('field_name') or '').strip()
            loc = (request.POST.get('location') or '').strip()
            area = _to_float(request.POST.get('land_area_acres'))
            soil = (request.POST.get('soil_type') or '').strip()
            irr = (request.POST.get('irrigation_source') or '').strip()
            status = request.POST.get('cultivation_status') or 'Active'
            own = request.POST.get('ownership_type') or 'Owned'
            prev = (request.POST.get('previous_crop_history') or '').strip()
            if fid > 0 and area > 0 and name and loc:
                execute(
                    """
                    UPDATE agricultural_fields
                    SET field_name=%s, location=%s, land_area_acres=%s, soil_type=%s,
                        irrigation_source=%s, cultivation_status=%s, previous_crop_history=%s,
                        ownership_type=%s, updated_at=NOW()
                    WHERE id=%s AND user_id=%s
                    """,
                    [name, loc, area, soil, irr, status, prev, own, fid, uid],
                )
                messages.success(request, 'Field updated successfully.')
        elif action == 'delete_field':
            fid = _to_int(request.POST.get('field_id'))
            execute('DELETE FROM agricultural_fields WHERE id=%s AND user_id=%s', [fid, uid])
            messages.success(request, 'Field deleted.')
        elif action == 'create_soil':
            fid = _to_int(request.POST.get('field_id'))
            soil_type = (request.POST.get('soil_type') or '').strip()
            ph = _to_float(request.POST.get('ph_level'), -1)
            n = _to_float(request.POST.get('nitrogen_kg_ha'))
            p = _to_float(request.POST.get('phosphorus_kg_ha'))
            k = _to_float(request.POST.get('potassium_kg_ha'))
            oc = _to_float(request.POST.get('organic_carbon_pct'))
            moist = _to_float(request.POST.get('moisture_pct'))
            tdate = (request.POST.get('tested_at') or '').strip() or date.today().isoformat()
            notes = (request.POST.get('lab_notes') or '').strip()
            if fid <= 0 or not soil_type or not (0 <= ph <= 14):
                messages.error(request, 'Valid field, soil type, and pH (0-14) are required.')
            else:
                execute(
                    """
                    INSERT INTO soil_records (user_id, field_id, soil_type, ph_level, nitrogen_kg_ha, phosphorus_kg_ha, potassium_kg_ha, organic_carbon_pct, moisture_pct, tested_at, lab_notes)
                    SELECT %s, id, %s, %s, %s, %s, %s, %s, %s, %s::date, %s
                    FROM agricultural_fields WHERE id=%s AND user_id=%s
                    """,
                    [uid, soil_type, ph, n, p, k, oc, moist, tdate, notes, fid, uid],
                )
                messages.success(request, 'Soil test record saved.')
        return redirect('farmer_lands')

    search = (request.GET.get('search') or '').strip()
    status_filter = (request.GET.get('status') or '').strip()
    fields = fetch_all(
        """
        SELECT id, field_name, location, land_area_acres, soil_type, irrigation_source,
               cultivation_status, previous_crop_history, ownership_type, created_at
        FROM agricultural_fields
        WHERE user_id=%s
          AND (%s = '' OR LOWER(field_name) LIKE '%%' || LOWER(%s) || '%%' OR LOWER(location) LIKE '%%' || LOWER(%s) || '%%' OR LOWER(soil_type) LIKE '%%' || LOWER(%s) || '%%')
          AND (%s = '' OR cultivation_status = %s)
        ORDER BY created_at DESC
        """,
        [uid, search, search, search, search, status_filter, status_filter],
    )
    all_fields = fetch_all('SELECT id, field_name, soil_type FROM agricultural_fields WHERE user_id=%s ORDER BY field_name', [uid])
    soil_records = fetch_all(
        """
        SELECT s.id, s.field_id, f.field_name, s.soil_type, s.ph_level, s.nitrogen_kg_ha,
               s.phosphorus_kg_ha, s.potassium_kg_ha, s.organic_carbon_pct, s.moisture_pct,
               s.tested_at::text AS tested_at, s.lab_notes
        FROM soil_records s
        JOIN agricultural_fields f ON f.id = s.field_id
        WHERE s.user_id=%s ORDER BY s.tested_at DESC
        """,
        [uid],
    )
    return render(request, 'farmer/lands.html', {
        'fields': fields,
        'all_fields': all_fields,
        'soil_records': soil_records,
        'search': search,
        'status_filter': status_filter,
        'today': date.today().isoformat(),
    })


@role_required('farmer', 'admin')
def crops_view(request):
    uid = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action in ('create_cycle', 'update_cycle'):
            fid = _to_int(request.POST.get('field_id'))
            cname = (request.POST.get('crop_name') or '').strip()
            cat = (request.POST.get('crop_category') or '').strip() or 'Cereal'
            season = request.POST.get('season') or 'Kharif'
            sow = request.POST.get('sowing_date') or date.today().isoformat()
            exp_h = request.POST.get('expected_harvest_date') or date.today().isoformat()
            act_h = (request.POST.get('actual_harvest_date') or '').strip() or None
            stage = request.POST.get('growth_stage') or 'Seedling'
            area = _to_float(request.POST.get('cultivated_area_acres'))
            exp_y = _to_float(request.POST.get('expected_yield_quintals'))
            act_y = _to_float(request.POST.get('actual_yield_quintals'))
            status = request.POST.get('cultivation_status') or 'Growing'
            notes = (request.POST.get('farmer_notes') or '').strip()
            img_url = (request.POST.get('existing_image_url') or '').strip()
            if request.FILES.get('image'):
                try:
                    img_url = save_uploaded_image(request.FILES['image'], uid, 'crop_cycle')
                except ValueError as exc:
                    messages.error(request, str(exc))
                    return redirect('farmer_crops')

            if fid <= 0 or not cname or area <= 0:
                messages.error(request, 'Field, crop name, and positive cultivated area are required.')
            elif action == 'create_cycle':
                execute(
                    """
                    INSERT INTO crop_cycles (
                        user_id, field_id, crop_name, crop_category, season, sowing_date, expected_harvest_date,
                        growth_stage, cultivated_area_acres, expected_yield_quintals, actual_yield_quintals,
                        cultivation_status, image_url, farmer_notes
                    )
                    SELECT %s, f.id, %s, %s, %s, %s::date, %s::date, %s, %s, %s, %s, %s, %s, %s
                    FROM agricultural_fields f WHERE f.id=%s AND f.user_id=%s
                    """,
                    [uid, cname, cat, season, sow, exp_h, stage, area, exp_y, act_y, status, img_url, notes, fid, uid],
                )
                messages.success(request, 'Crop cycle created.')
            else:
                cid = _to_int(request.POST.get('cycle_id'))
                execute(
                    """
                    UPDATE crop_cycles
                    SET field_id=%s, crop_name=%s, crop_category=%s, season=%s,
                        sowing_date=%s::date, expected_harvest_date=%s::date, actual_harvest_date=%s::date,
                        growth_stage=%s, cultivated_area_acres=%s, expected_yield_quintals=%s,
                        actual_yield_quintals=%s, cultivation_status=%s, image_url=%s, farmer_notes=%s, updated_at=NOW()
                    WHERE id=%s AND user_id=%s
                    """,
                    [fid, cname, cat, season, sow, exp_h, act_h, stage, area, exp_y, act_y, status, img_url, notes, cid, uid],
                )
                messages.success(request, 'Crop cycle updated.')
        elif action == 'delete_cycle':
            cid = _to_int(request.POST.get('cycle_id'))
            execute('DELETE FROM crop_cycles WHERE id=%s AND user_id=%s', [cid, uid])
            messages.success(request, 'Crop cycle deleted.')
        return redirect('farmer_crops')

    search = (request.GET.get('search') or '').strip()
    status_filter = (request.GET.get('status') or '').strip()
    cycles = fetch_all(
        """
        SELECT c.id, c.field_id, f.field_name, c.crop_name, c.crop_category, c.season,
               c.sowing_date::text AS sowing_date, c.expected_harvest_date::text AS expected_harvest_date,
               COALESCE(c.actual_harvest_date::text, '') AS actual_harvest_date,
               c.growth_stage, c.cultivated_area_acres, c.expected_yield_quintals,
               c.actual_yield_quintals, c.cultivation_status, c.image_url, c.farmer_notes
        FROM crop_cycles c
        JOIN agricultural_fields f ON f.id = c.field_id
        WHERE c.user_id=%s
          AND (%s = '' OR LOWER(c.crop_name) LIKE '%%' || LOWER(%s) || '%%' OR LOWER(f.field_name) LIKE '%%' || LOWER(%s) || '%%')
          AND (%s = '' OR c.cultivation_status = %s)
        ORDER BY c.sowing_date DESC, c.id DESC
        """,
        [uid, search, search, search, status_filter, status_filter],
    )
    fields = fetch_all('SELECT id, field_name FROM agricultural_fields WHERE user_id=%s ORDER BY field_name', [uid])
    crop_catalog = fetch_all('SELECT name, telugu_name, category, season, duration_days, water_requirement, expected_yield_per_acre, growing_guide FROM crop_master WHERE is_active=TRUE ORDER BY name')
    return render(request, 'farmer/crops.html', {
        'cycles': cycles,
        'fields': fields,
        'crop_catalog': crop_catalog,
        'search': search,
        'status_filter': status_filter,
        'today': date.today().isoformat(),
    })


@role_required('farmer', 'admin')
def recommendations_view(request):
    uid = request.agrismart_user['id']
    results = None
    form_vals = {
        'soil_type': 'Black',
        'soil_ph': '7.0',
        'temperature_c': '29',
        'rainfall_mm': '850',
        'humidity_pct': '65',
        'season': 'Kharif',
        'water_availability': 'Moderate',
        'field_id': '',
    }

    if request.method == 'POST':
        form_vals = {
            'soil_type': request.POST.get('soil_type') or 'Black',
            'soil_ph': request.POST.get('soil_ph') or '7.0',
            'temperature_c': request.POST.get('temperature_c') or '29',
            'rainfall_mm': request.POST.get('rainfall_mm') or '850',
            'humidity_pct': request.POST.get('humidity_pct') or '65',
            'season': request.POST.get('season') or 'Kharif',
            'water_availability': request.POST.get('water_availability') or 'Moderate',
            'field_id': request.POST.get('field_id') or '',
        }
        rules = fetch_all(
            """
            SELECT id, crop_id, crop_name, soil_types, ph_min, ph_max, temp_min, temp_max,
                   rainfall_min, rainfall_max, humidity_min, humidity_max, seasons,
                   water_availability_levels, weight_soil, weight_ph, weight_climate,
                   weight_season_water, growing_requirements, advisory_note, is_active
            FROM crop_recommendation_rules WHERE is_active = TRUE
            """
        )
        results = evaluate_crop_rules(form_vals, rules)
        top_crop = results[0]['crop_name'] if results else ''
        top_score = results[0]['score'] if results else 0.0
        fid = _to_int(form_vals['field_id']) or None
        execute(
            """
            INSERT INTO crop_recommendations (
                user_id, field_id, soil_type, soil_ph, temperature_c, rainfall_mm,
                humidity_pct, season, water_availability, method_label, results_json, top_crop, top_score
            ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s)
            """,
            [
                uid, fid, form_vals['soil_type'], _to_float(form_vals['soil_ph'], 7.0),
                _to_float(form_vals['temperature_c'], 29.0), _to_float(form_vals['rainfall_mm'], 850.0),
                _to_float(form_vals['humidity_pct'], 65.0), form_vals['season'], form_vals['water_availability'],
                'Rule-Based Suitability Engine (Deterministic - Non-ML)',
                json.dumps(results), top_crop, top_score,
            ],
        )
        messages.success(request, f'Evaluated {len(results)} crop rules. Top match: {top_crop} ({top_score}%).')

    history = fetch_all(
        """
        SELECT id, soil_type, soil_ph, temperature_c, rainfall_mm, humidity_pct,
               season, water_availability, top_crop, top_score, created_at
        FROM crop_recommendations WHERE user_id=%s ORDER BY created_at DESC LIMIT 12
        """,
        [uid],
    )
    fields = fetch_all('SELECT id, field_name, soil_type FROM agricultural_fields WHERE user_id=%s ORDER BY field_name', [uid])
    rules = fetch_all('SELECT crop_name, soil_types, ph_min, ph_max, seasons, water_availability_levels FROM crop_recommendation_rules WHERE is_active=TRUE ORDER BY crop_name')
    return render(request, 'farmer/recommendations.html', {
        'results': results,
        'form_vals': form_vals,
        'history': history,
        'fields': fields,
        'rules': rules,
    })


@role_required('farmer', 'admin')
def weather_view(request):
    uid = request.agrismart_user['id']
    prof = fetch_one(
        "SELECT COALESCE(NULLIF(district,''),'Warangal') AS district, latitude, longitude FROM farmer_profiles WHERE user_id=%s",
        [uid],
    )
    location = (request.GET.get('location') or '').strip() or (prof['district'] if prof else 'Warangal')
    lat = _to_float(request.GET.get('lat'), float(prof['latitude']) if prof and prof['latitude'] else 17.9689)
    lon = _to_float(request.GET.get('lon'), float(prof['longitude']) if prof and prof['longitude'] else 79.5941)
    force = request.GET.get('refresh') == 'true'
    weather = fetch_weather(location, lat, lon, force)
    return render(request, 'farmer/weather.html', {
        'weather': weather,
        'location': location,
        'lat': lat,
        'lon': lon,
    })


@role_required('farmer', 'admin')
def irrigation_view(request):
    uid = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'create':
            fid = _to_int(request.POST.get('field_id'))
            ccid = _to_int(request.POST.get('crop_cycle_id')) or None
            title = (request.POST.get('title') or '').strip()
            method = request.POST.get('irrigation_method') or 'Drip'
            sdate = request.POST.get('scheduled_date') or date.today().isoformat()
            stime = request.POST.get('scheduled_time') or '06:00'
            dur = max(1, _to_int(request.POST.get('duration_minutes'), 60))
            liters = max(0.0, _to_float(request.POST.get('planned_water_liters'), 1000))
            recur = request.POST.get('recurrence') or 'Once'
            notes = (request.POST.get('notes') or '').strip()
            if fid > 0 and title:
                execute(
                    """
                    INSERT INTO irrigation_schedules (
                        user_id, field_id, crop_cycle_id, title, irrigation_method,
                        scheduled_date, scheduled_time, duration_minutes, planned_water_liters,
                        reminder_enabled, reminder_minutes_before, recurrence, notes
                    )
                    SELECT %s, f.id, %s, %s, %s, %s::date, %s, %s, %s, TRUE, 30, %s, %s
                    FROM agricultural_fields f WHERE f.id=%s AND f.user_id=%s
                    """,
                    [uid, ccid, title, method, sdate, stime, dur, liters, recur, notes, fid, uid],
                )
                messages.success(request, 'Irrigation schedule created.')
            else:
                messages.error(request, 'Field and schedule title are required.')
        elif action == 'complete':
            sid = _to_int(request.POST.get('schedule_id'))
            row = fetch_one(
                """
                UPDATE irrigation_schedules SET status='Completed', updated_at=NOW()
                WHERE id=%s AND user_id=%s
                RETURNING field_id, crop_cycle_id, irrigation_method, duration_minutes, planned_water_liters
                """,
                [sid, uid],
            )
            if row:
                actual_liters = _to_float(request.POST.get('actual_water_liters')) or float(row['planned_water_liters'])
                execute(
                    """
                    INSERT INTO irrigation_logs (user_id, schedule_id, field_id, crop_cycle_id, duration_minutes, water_used_liters, irrigation_method, notes)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    [uid, sid, row['field_id'], row['crop_cycle_id'], row['duration_minutes'], actual_liters, row['irrigation_method'], 'Completed from schedule'],
                )
                messages.success(request, 'Irrigation marked completed and logged.')
        elif action == 'delete':
            sid = _to_int(request.POST.get('schedule_id'))
            execute('DELETE FROM irrigation_schedules WHERE id=%s AND user_id=%s', [sid, uid])
            messages.success(request, 'Irrigation schedule deleted.')
        return redirect('farmer_irrigation')

    schedules = fetch_all(
        """
        SELECT s.id, s.field_id, f.field_name, COALESCE(cc.crop_name,'') AS crop_name,
               s.title, s.irrigation_method, s.scheduled_date::text AS scheduled_date,
               s.scheduled_time, s.duration_minutes, s.planned_water_liters, s.recurrence, s.status, s.notes
        FROM irrigation_schedules s
        JOIN agricultural_fields f ON f.id = s.field_id
        LEFT JOIN crop_cycles cc ON cc.id = s.crop_cycle_id
        WHERE s.user_id=%s ORDER BY s.scheduled_date DESC, s.scheduled_time ASC
        """,
        [uid],
    )
    logs = fetch_all(
        """
        SELECT l.id, f.field_name, l.irrigated_at, l.duration_minutes, l.water_used_liters, l.irrigation_method, l.notes
        FROM irrigation_logs l
        JOIN agricultural_fields f ON f.id = l.field_id
        WHERE l.user_id=%s ORDER BY l.irrigated_at DESC LIMIT 50
        """,
        [uid],
    )
    water_by_field = fetch_all(
        """
        SELECT f.field_name, COALESCE(SUM(l.water_used_liters),0)::float AS total_liters, COUNT(*) AS sessions
        FROM irrigation_logs l
        JOIN agricultural_fields f ON f.id = l.field_id
        WHERE l.user_id=%s GROUP BY f.field_name
        """,
        [uid],
    )
    fields = fetch_all('SELECT id, field_name FROM agricultural_fields WHERE user_id=%s ORDER BY field_name', [uid])
    cycles = fetch_all('SELECT id, crop_name FROM crop_cycles WHERE user_id=%s ORDER BY id DESC', [uid])
    return render(request, 'farmer/irrigation.html', {
        'schedules': schedules,
        'logs': logs,
        'water_by_field': water_by_field,
        'fields': fields,
        'cycles': cycles,
        'today': date.today().isoformat(),
    })


@role_required('farmer', 'admin')
def crop_health_view(request):
    uid = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'create':
            cname = (request.POST.get('crop_name') or '').strip()
            symptoms = (request.POST.get('observed_symptoms') or '').strip()
            part = request.POST.get('affected_part') or 'Leaves'
            severity = request.POST.get('severity') or 'Medium'
            status = request.POST.get('health_status') or 'Monitoring'
            ccid = _to_int(request.POST.get('crop_cycle_id')) or None
            notes = (request.POST.get('notes') or '').strip()
            img_url = ''
            if request.FILES.get('image'):
                try:
                    img_url = save_uploaded_image(request.FILES['image'], uid, 'crop_health')
                except ValueError as exc:
                    messages.error(request, str(exc))
                    return redirect('farmer_crop_health')

            if not cname or not symptoms:
                messages.error(request, 'Crop name and observed symptoms are required.')
            else:
                matched = 'General Field Observation (No automated AI diagnosis)'
                guidance = 'Isolate affected plants, document progression with clear daylight photos, avoid unverified chemical sprays, and consult your Mandal Agriculture Officer.'
                consult = severity in ('High', 'Critical')
                sym_l = symptoms.lower()
                crop_l = cname.lower()
                for entry in DISEASE_LIBRARY:
                    if entry['crop'].lower() == crop_l and any(k in sym_l for k in ('spot', 'curl', 'yellow', 'whitefly', 'lesion', 'blight')):
                        matched = entry['condition_name'] + ' (Reference Library Match)'
                        guidance = entry['preventive_guidance']
                        consult = entry['consult_expert'] or consult
                        break
                execute(
                    """
                    INSERT INTO crop_health_records (
                        user_id, crop_cycle_id, crop_name, health_status, observed_symptoms,
                        affected_part, severity, image_url, matched_condition, preventive_guidance,
                        expert_consultation_recommended, notes
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    [uid, ccid, cname, status, symptoms, part, severity, img_url, matched, guidance, consult, notes],
                )
                messages.success(request, f'Health observation saved ({matched}).')
        elif action == 'delete':
            rid = _to_int(request.POST.get('record_id'))
            execute('DELETE FROM crop_health_records WHERE id=%s AND user_id=%s', [rid, uid])
            messages.success(request, 'Health record deleted.')
        return redirect('farmer_crop_health')

    records = fetch_all(
        """
        SELECT id, crop_name, health_status, observed_symptoms, affected_part, severity,
               image_url, matched_condition, preventive_guidance, expert_consultation_recommended,
               recorded_date::text AS recorded_date, notes
        FROM crop_health_records WHERE user_id=%s ORDER BY recorded_date DESC, id DESC
        """,
        [uid],
    )
    cycles = fetch_all('SELECT id, crop_name FROM crop_cycles WHERE user_id=%s ORDER BY id DESC', [uid])
    return render(request, 'farmer/crop_health.html', {
        'records': records,
        'disease_library': DISEASE_LIBRARY,
        'cycles': cycles,
    })


@role_required('farmer', 'admin')
def market_prices_view(request):
    search = (request.GET.get('search') or '').strip()
    crop = (request.GET.get('crop') or '').strip()
    items = fetch_all(
        """
        SELECT id, crop_name, variety, market_location, state, min_price_per_quintal,
               max_price_per_quintal, modal_price_per_quintal, price_date::text AS price_date, source_label
        FROM market_prices
        WHERE (%s = '' OR LOWER(crop_name) LIKE '%%' || LOWER(%s) || '%%' OR LOWER(market_location) LIKE '%%' || LOWER(%s) || '%%')
          AND (%s = '' OR LOWER(crop_name) = LOWER(%s))
        ORDER BY price_date DESC, crop_name ASC
        """,
        [search, search, search, crop, crop],
    )
    trends = fetch_all(
        """
        SELECT crop_name, price_date::text AS price_date, ROUND(AVG(modal_price_per_quintal)::numeric, 2)::float AS modal_price
        FROM market_prices GROUP BY crop_name, price_date ORDER BY price_date ASC
        """
    )
    crops_distinct = sorted({item['crop_name'] for item in items})
    return render(request, 'farmer/market_prices.html', {
        'items': items,
        'trends_json': json.dumps(trends),
        'crops_distinct': crops_distinct,
        'search': search,
        'crop_filter': crop,
    })


@role_required('farmer', 'admin')
def finance_view(request):
    uid = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'create_expense':
            title = (request.POST.get('title') or '').strip()
            cat = request.POST.get('category') or 'Other'
            amt = _to_float(request.POST.get('amount'))
            edate = request.POST.get('expense_date') or date.today().isoformat()
            season = request.POST.get('season') or 'Kharif'
            pm = request.POST.get('payment_method') or 'Cash'
            fid = _to_int(request.POST.get('field_id')) or None
            notes = (request.POST.get('notes') or '').strip()
            if title and amt > 0:
                execute(
                    """
                    INSERT INTO expenses (user_id, field_id, category, title, amount, expense_date, season, payment_method, notes)
                    VALUES (%s,%s,%s,%s,%s,%s::date,%s,%s,%s)
                    """,
                    [uid, fid, cat, title, amt, edate, season, pm, notes],
                )
                messages.success(request, 'Expense recorded.')
            else:
                messages.error(request, 'Expense title and positive amount are required.')
        elif action == 'delete_expense':
            execute('DELETE FROM expenses WHERE id=%s AND user_id=%s', [_to_int(request.POST.get('expense_id')), uid])
            messages.success(request, 'Expense deleted.')
        elif action == 'create_income':
            cname = (request.POST.get('crop_name') or '').strip()
            qty = _to_float(request.POST.get('quantity_sold_quintals'))
            ppq = _to_float(request.POST.get('price_per_quintal'))
            buyer = (request.POST.get('buyer_name') or '').strip() or 'Local Mandi'
            sdate = request.POST.get('sale_date') or date.today().isoformat()
            season = request.POST.get('season') or 'Kharif'
            notes = (request.POST.get('notes') or '').strip()
            if cname and qty > 0 and ppq > 0:
                execute(
                    """
                    INSERT INTO income_records (user_id, crop_name, quantity_sold_quintals, price_per_quintal, total_amount, buyer_name, sale_date, season, notes)
                    VALUES (%s,%s,%s,%s,%s,%s,%s::date,%s,%s)
                    """,
                    [uid, cname, qty, ppq, qty * ppq, buyer, sdate, season, notes],
                )
                messages.success(request, 'Income sale recorded.')
            else:
                messages.error(request, 'Crop name, positive quantity, and price are required.')
        elif action == 'delete_income':
            execute('DELETE FROM income_records WHERE id=%s AND user_id=%s', [_to_int(request.POST.get('income_id')), uid])
            messages.success(request, 'Income record deleted.')
        elif action == 'create_harvest':
            cname = (request.POST.get('crop_name') or '').strip()
            hdate = request.POST.get('harvest_date') or date.today().isoformat()
            qty = _to_float(request.POST.get('quantity_quintals'))
            grade = request.POST.get('quality_grade') or 'Grade A'
            storage = (request.POST.get('storage_location') or '').strip() or 'On-Farm Storage'
            moist = _to_float(request.POST.get('moisture_pct'), 12.0)
            season = request.POST.get('season') or 'Kharif'
            fid = _to_int(request.POST.get('field_id')) or None
            if cname and qty > 0:
                execute(
                    """
                    INSERT INTO harvest_records (user_id, field_id, crop_name, harvest_date, quantity_quintals, quality_grade, storage_location, moisture_pct, season)
                    VALUES (%s,%s,%s,%s::date,%s,%s,%s,%s,%s)
                    """,
                    [uid, fid, cname, hdate, qty, grade, storage, moist, season],
                )
                messages.success(request, 'Harvest record added.')
            else:
                messages.error(request, 'Crop name and positive harvest quantity are required.')
        return redirect('farmer_finance')

    total_exp = float(fetch_scalar('SELECT COALESCE(SUM(amount),0) FROM expenses WHERE user_id=%s', [uid], 0) or 0)
    total_rev = float(fetch_scalar('SELECT COALESCE(SUM(total_amount),0) FROM income_records WHERE user_id=%s', [uid], 0) or 0)
    expenses = fetch_all(
        """
        SELECT e.id, COALESCE(f.field_name,'') AS field_name, e.category, e.title, e.amount,
               e.expense_date::text AS expense_date, e.season, e.payment_method, e.notes
        FROM expenses e
        LEFT JOIN agricultural_fields f ON f.id = e.field_id
        WHERE e.user_id=%s ORDER BY e.expense_date DESC, e.id DESC
        """,
        [uid],
    )
    income = fetch_all(
        """
        SELECT id, crop_name, quantity_sold_quintals, price_per_quintal, total_amount,
               buyer_name, sale_date::text AS sale_date, season, notes
        FROM income_records WHERE user_id=%s ORDER BY sale_date DESC, id DESC
        """,
        [uid],
    )
    harvests = fetch_all(
        """
        SELECT h.id, COALESCE(f.field_name,'') AS field_name, h.crop_name, h.harvest_date::text AS harvest_date,
               h.quantity_quintals, h.quality_grade, h.storage_location, h.moisture_pct, h.season
        FROM harvest_records h
        LEFT JOIN agricultural_fields f ON f.id = h.field_id
        WHERE h.user_id=%s ORDER BY h.harvest_date DESC, h.id DESC
        """,
        [uid],
    )
    monthly = fetch_all(
        """
        SELECT m AS month, COALESCE(SUM(rev),0)::float AS revenue, COALESCE(SUM(exp),0)::float AS expenses
        FROM (
            SELECT TO_CHAR(sale_date, 'YYYY-MM') AS m, total_amount AS rev, 0::numeric AS exp FROM income_records WHERE user_id=%s
            UNION ALL
            SELECT TO_CHAR(expense_date, 'YYYY-MM') AS m, 0::numeric AS rev, amount AS exp FROM expenses WHERE user_id=%s
        ) s GROUP BY m ORDER BY m ASC
        """,
        [uid, uid],
    )
    fields = fetch_all('SELECT id, field_name FROM agricultural_fields WHERE user_id=%s ORDER BY field_name', [uid])
    return render(request, 'farmer/finance.html', {
        'summary': {'total_expenses': total_exp, 'total_revenue': total_rev, 'net_profit': total_rev - total_exp},
        'expenses': expenses,
        'income': income,
        'harvests': harvests,
        'monthly_json': json.dumps(monthly),
        'fields': fields,
        'today': date.today().isoformat(),
    })


@role_required('farmer', 'admin')
def schemes_view(request):
    search = (request.GET.get('search') or '').strip()
    schemes = fetch_all(
        """
        SELECT id, scheme_name, category, description, eligibility_criteria,
               required_documents, application_process, official_website, last_verified_date::text AS last_verified_date
        FROM government_schemes
        WHERE status='Active'
          AND (%s = '' OR LOWER(scheme_name) LIKE '%%' || LOWER(%s) || '%%' OR LOWER(category) LIKE '%%' || LOWER(%s) || '%%')
        ORDER BY id DESC
        """,
        [search, search, search],
    )
    return render(request, 'farmer/schemes.html', {'schemes': schemes, 'search': search})


@role_required('farmer', 'admin')
def notifications_view(request):
    uid = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'mark_read':
            nid = _to_int(request.POST.get('notification_id'))
            execute('UPDATE notifications SET is_read=TRUE WHERE id=%s AND user_id=%s', [nid, uid])
        elif action == 'mark_all':
            execute('UPDATE notifications SET is_read=TRUE WHERE user_id=%s', [uid])
            messages.success(request, 'All notifications marked as read.')
        return redirect('farmer_notifications')

    notifications = fetch_all(
        'SELECT id, type, title, message, link, is_read, created_at FROM notifications WHERE user_id=%s ORDER BY created_at DESC LIMIT 50',
        [uid],
    )
    announcements = fetch_all(
        'SELECT id, title, content, category, priority, target_role, created_at FROM announcements WHERE is_published=TRUE AND (expires_at IS NULL OR expires_at > NOW()) ORDER BY created_at DESC LIMIT 20'
    )
    return render(request, 'farmer/notifications.html', {
        'notifications': notifications,
        'announcements': announcements,
    })


def _build_report(report_type: str, uid: int, scope_all: bool):
    where_sql = '' if scope_all else 'WHERE user_id=%s'
    params = [] if scope_all else [uid]

    if report_type == 'crop_production':
        title = 'Crop Production Report'
        cols = ['ID', 'Crop', 'Category', 'Season', 'Field', 'Area (Acres)', 'Sowing Date', 'Expected Harvest', 'Stage', 'Status', 'Expected Yield (Q)', 'Actual Yield (Q)']
        q = 'SELECT cc.id, cc.crop_name, cc.crop_category, cc.season, f.field_name, cc.cultivated_area_acres, cc.sowing_date::text, cc.expected_harvest_date::text, cc.growth_stage, cc.cultivation_status, cc.expected_yield_quintals, cc.actual_yield_quintals FROM crop_cycles cc JOIN agricultural_fields f ON f.id=cc.field_id'
        if not scope_all:
            q += ' WHERE cc.user_id=%s'
        q += ' ORDER BY cc.sowing_date DESC'
        rows = [[str(r['id']), r['crop_name'], r['crop_category'], r['season'], r['field_name'], f"{float(r['cultivated_area_acres']):.2f}", r['sowing_date'], r['expected_harvest_date'], r['growth_stage'], r['cultivation_status'], f"{float(r['expected_yield_quintals']):.2f}", f"{float(r['actual_yield_quintals']):.2f}"] for r in fetch_all(q, params)]
    elif report_type == 'expenses':
        title = 'Agricultural Expense Report'
        cols = ['ID', 'Date', 'Title', 'Category', 'Season', 'Payment Method', 'Amount (INR)']
        q = f'SELECT id, expense_date::text AS dt, title, category, season, payment_method, amount FROM expenses {where_sql} ORDER BY expense_date DESC'
        rows = [[str(r['id']), r['dt'], r['title'], r['category'], r['season'], r['payment_method'], f"{float(r['amount']):.2f}"] for r in fetch_all(q, params)]
    elif report_type == 'revenue':
        title = 'Agricultural Revenue Report'
        cols = ['ID', 'Sale Date', 'Crop', 'Quantity (Q)', 'Price/Quintal (INR)', 'Total Revenue (INR)', 'Buyer', 'Season']
        q = f'SELECT id, sale_date::text AS dt, crop_name, quantity_sold_quintals, price_per_quintal, total_amount, buyer_name, season FROM income_records {where_sql} ORDER BY sale_date DESC'
        rows = [[str(r['id']), r['dt'], r['crop_name'], f"{float(r['quantity_sold_quintals']):.2f}", f"{float(r['price_per_quintal']):.2f}", f"{float(r['total_amount']):.2f}", r['buyer_name'], r['season']] for r in fetch_all(q, params)]
    elif report_type == 'profit_loss':
        title = 'Profit & Loss Report'
        cols = ['Season', 'Total Revenue (INR)', 'Total Expenses (INR)', 'Net Profit (INR)']
        q = f"""
            SELECT season, COALESCE(SUM(rev),0) AS rev, COALESCE(SUM(exp),0) AS exp FROM (
                SELECT season, total_amount AS rev, 0::numeric AS exp FROM income_records {where_sql}
                UNION ALL
                SELECT season, 0::numeric AS rev, amount AS exp FROM expenses {where_sql}
            ) t GROUP BY season ORDER BY season
        """
        p = [] if scope_all else [uid, uid]
        rows = [[r['season'], f"{float(r['rev']):.2f}", f"{float(r['exp']):.2f}", f"{float(r['rev']) - float(r['exp']):.2f}"] for r in fetch_all(q, p)]
    elif report_type == 'land_utilization':
        title = 'Land Utilization Report'
        cols = ['ID', 'Field Name', 'Location', 'Area (Acres)', 'Soil Type', 'Irrigation Source', 'Status', 'Ownership']
        q = f'SELECT id, field_name, location, land_area_acres, soil_type, irrigation_source, cultivation_status, ownership_type FROM agricultural_fields {where_sql} ORDER BY id DESC'
        rows = [[str(r['id']), r['field_name'], r['location'], f"{float(r['land_area_acres']):.2f}", r['soil_type'], r['irrigation_source'], r['cultivation_status'], r['ownership_type']] for r in fetch_all(q, params)]
    elif report_type == 'irrigation':
        title = 'Irrigation & Water Usage Report'
        cols = ['Log ID', 'Field', 'Method', 'Duration (Min)', 'Water Used (Liters)', 'Date']
        q = 'SELECT l.id, f.field_name, l.irrigation_method, l.duration_minutes, l.water_used_liters, l.irrigated_at::date::text AS dt FROM irrigation_logs l JOIN agricultural_fields f ON f.id=l.field_id'
        if not scope_all:
            q += ' WHERE l.user_id=%s'
        q += ' ORDER BY l.irrigated_at DESC'
        rows = [[str(r['id']), r['field_name'], r['irrigation_method'], str(r['duration_minutes']), f"{float(r['water_used_liters']):.1f}", r['dt']] for r in fetch_all(q, params)]
    elif report_type == 'harvest':
        title = 'Harvest Report'
        cols = ['ID', 'Crop', 'Harvest Date', 'Quantity (Q)', 'Grade', 'Storage', 'Moisture (%)', 'Season']
        q = f'SELECT id, crop_name, harvest_date::text AS dt, quantity_quintals, quality_grade, storage_location, moisture_pct, season FROM harvest_records {where_sql} ORDER BY harvest_date DESC'
        rows = [[str(r['id']), r['crop_name'], r['dt'], f"{float(r['quantity_quintals']):.2f}", r['quality_grade'], r['storage_location'], f"{float(r['moisture_pct']):.1f}", r['season']] for r in fetch_all(q, params)]
    else:
        report_type = 'seasonal_performance'
        title = 'Seasonal Performance Report'
        cols = ['Season', 'Crop Cycles', 'Cultivated Area (Acres)', 'Harvested (Q)', 'Total Expenses (INR)', 'Total Revenue (INR)']
        and_c = '' if scope_all else ' AND c.user_id=%s'
        and_h = '' if scope_all else ' AND h.user_id=%s'
        and_e = '' if scope_all else ' AND e.user_id=%s'
        and_i = '' if scope_all else ' AND i.user_id=%s'
        q = f"""
            WITH seasons AS (
                SELECT DISTINCT season FROM crop_cycles {where_sql}
                UNION SELECT DISTINCT season FROM expenses {where_sql}
                UNION SELECT DISTINCT season FROM income_records {where_sql}
            )
            SELECT s.season,
                   COALESCE((SELECT COUNT(*) FROM crop_cycles c WHERE c.season=s.season {and_c}),0) AS cnt,
                   COALESCE((SELECT SUM(cultivated_area_acres) FROM crop_cycles c WHERE c.season=s.season {and_c}),0) AS area,
                   COALESCE((SELECT SUM(quantity_quintals) FROM harvest_records h WHERE h.season=s.season {and_h}),0) AS harv,
                   COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.season=s.season {and_e}),0) AS exp,
                   COALESCE((SELECT SUM(total_amount) FROM income_records i WHERE i.season=s.season {and_i}),0) AS rev
            FROM seasons s ORDER BY s.season
        """
        p = [] if scope_all else [uid] * 8
        rows = [[r['season'], str(r['cnt']), f"{float(r['area']):.2f}", f"{float(r['harv']):.2f}", f"{float(r['exp']):.2f}", f"{float(r['rev']):.2f}"] for r in fetch_all(q, p)]
    return report_type, title, cols, rows


@role_required('farmer', 'admin')
def reports_view(request):
    user = request.agrismart_user
    report_type = request.GET.get('type') or 'crop_production'
    scope_all = user['role'] == 'admin' and request.GET.get('scope') != 'self'
    report_type, title, columns, rows = _build_report(report_type, user['id'], scope_all)

    if request.GET.get('format') == 'csv':
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(columns)
        writer.writerows(rows)
        response = HttpResponse(buf.getvalue(), content_type='text/csv; charset=utf-8')
        response['Content-Disposition'] = f'attachment; filename="agrismart_{report_type}_report.csv"'
        return response

    report_types = [
        ('crop_production', 'Crop Production'),
        ('expenses', 'Expenses'),
        ('revenue', 'Revenue'),
        ('profit_loss', 'Profit & Loss'),
        ('land_utilization', 'Land Utilization'),
        ('irrigation', 'Irrigation & Water'),
        ('harvest', 'Harvest'),
        ('seasonal_performance', 'Seasonal Performance'),
    ]
    return render(request, 'farmer/reports.html', {
        'report_type': report_type,
        'report_types': report_types,
        'title': title,
        'columns': columns,
        'rows': rows,
    })


@role_required('farmer', 'admin')
def profile_view(request):
    uid = request.agrismart_user['id']
    if request.method == 'POST':
        full_name = (request.POST.get('full_name') or '').strip()
        phone = (request.POST.get('phone') or '').strip()
        lang = 'te' if request.POST.get('preferred_language') == 'te' else 'en'
        village = (request.POST.get('village') or '').strip()
        mandal = (request.POST.get('mandal') or '').strip()
        district = (request.POST.get('district') or '').strip()
        state = (request.POST.get('state') or '').strip() or 'Telangana'
        exp_years = max(0, _to_int(request.POST.get('experience_years'), 0))
        primary_crops = (request.POST.get('primary_crops') or '').strip()
        farming_type = (request.POST.get('farming_type') or '').strip()
        lat = _to_float(request.POST.get('latitude'), 17.3850)
        lon = _to_float(request.POST.get('longitude'), 78.4867)

        if len(full_name) < 2:
            messages.error(request, 'Full name is required.')
        else:
            execute('UPDATE users SET full_name=%s, phone=%s, preferred_language=%s, updated_at=NOW() WHERE id=%s', [full_name, phone, lang, uid])
            execute(
                """
                INSERT INTO farmer_profiles (user_id, village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT (user_id) DO UPDATE SET
                    village=EXCLUDED.village, mandal=EXCLUDED.mandal, district=EXCLUDED.district,
                    state=EXCLUDED.state, experience_years=EXCLUDED.experience_years,
                    primary_crops=EXCLUDED.primary_crops, farming_type=EXCLUDED.farming_type,
                    latitude=EXCLUDED.latitude, longitude=EXCLUDED.longitude, updated_at=NOW()
                """,
                [uid, village, mandal, district, state, exp_years, primary_crops, farming_type, lat, lon],
            )
            request.session['lang'] = lang
            messages.success(request, 'Profile updated successfully.')
        return redirect('farmer_profile')

    profile = fetch_one(
        'SELECT village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude FROM farmer_profiles WHERE user_id=%s',
        [uid],
    ) or {}
    return render(request, 'farmer/profile.html', {'profile': profile})
