import json
from datetime import date

from django.contrib import messages
from django.shortcuts import redirect, render

from .auth import get_client_ip, role_required
from .db import execute, execute_returning_id, fetch_all, fetch_one, fetch_scalar
from .services import record_audit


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


@role_required('admin')
def admin_dashboard(request):
    total_farmers = fetch_scalar("SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='farmer'", default=0)
    active_farmers = fetch_scalar("SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='farmer' AND u.is_active=TRUE", default=0)
    field_row = fetch_one('SELECT COUNT(*) AS cnt, COALESCE(SUM(land_area_acres),0) AS area FROM agricultural_fields') or {}
    active_cycles = fetch_scalar("SELECT COUNT(*) FROM crop_cycles WHERE cultivation_status='Growing'", default=0)
    active_schemes = fetch_scalar("SELECT COUNT(*) FROM government_schemes WHERE status='Active'", default=0)
    active_rules = fetch_scalar('SELECT COUNT(*) FROM crop_recommendation_rules WHERE is_active=TRUE', default=0)
    system_expenses = float(fetch_scalar('SELECT COALESCE(SUM(amount),0) FROM expenses', default=0) or 0)
    system_revenue = float(fetch_scalar('SELECT COALESCE(SUM(total_amount),0) FROM income_records', default=0) or 0)

    crop_distribution = fetch_all(
        'SELECT crop_name, COUNT(*) AS cycles, COALESCE(SUM(cultivated_area_acres),0)::float AS area_acres FROM crop_cycles GROUP BY crop_name ORDER BY COUNT(*) DESC'
    )
    recent_audit_logs = fetch_all(
        'SELECT id, user_email, user_role, action, entity_type, details, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 8'
    )
    return render(request, 'admin_portal/dashboard.html', {
        'stats': {
            'total_farmers': total_farmers,
            'active_farmers': active_farmers,
            'total_fields': field_row.get('cnt', 0),
            'total_land_acres': float(field_row.get('area', 0) or 0),
            'active_crop_cycles': active_cycles,
            'active_schemes': active_schemes,
            'active_rules': active_rules,
            'system_expenses': system_expenses,
            'system_revenue': system_revenue,
        },
        'crop_distribution_json': json.dumps(crop_distribution),
        'crop_distribution': crop_distribution,
        'recent_audit_logs': recent_audit_logs,
    })


@role_required('admin')
def admin_farmers(request):
    admin = request.agrismart_user
    if request.method == 'POST':
        fid = _to_int(request.POST.get('farmer_id'))
        new_active = request.POST.get('is_active') == 'true'
        execute('UPDATE users SET is_active=%s, updated_at=NOW() WHERE id=%s', [new_active, fid])
        record_audit(admin['id'], admin['email'], 'admin', 'TOGGLE_FARMER_STATUS', 'users', str(fid), f'Set is_active={new_active}', get_client_ip(request))
        messages.success(request, 'Farmer account status updated.')
        return redirect('admin_farmers')

    search = (request.GET.get('search') or '').strip()
    farmers = fetch_all(
        """
        SELECT u.id, u.full_name, u.email, u.phone, u.preferred_language, u.is_active,
               u.last_login_at, u.created_at,
               COALESCE(fp.district,'') AS district, COALESCE(fp.state,'') AS state, COALESCE(fp.primary_crops,'') AS primary_crops,
               (SELECT COUNT(*) FROM agricultural_fields af WHERE af.user_id=u.id) AS field_count,
               (SELECT COALESCE(SUM(land_area_acres),0) FROM agricultural_fields af WHERE af.user_id=u.id) AS total_area_acres
        FROM users u
        JOIN roles r ON r.id = u.role_id
        LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
        WHERE r.name = 'farmer'
          AND (%s = '' OR LOWER(u.full_name) LIKE '%%' || LOWER(%s) || '%%' OR LOWER(u.email) LIKE '%%' || LOWER(%s) || '%%')
        ORDER BY u.created_at DESC
        """,
        [search, search, search],
    )
    return render(request, 'admin_portal/farmers.html', {'farmers': farmers, 'search': search})


@role_required('admin')
def admin_crops_rules(request):
    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'upsert_crop':
            cid = _to_int(request.POST.get('crop_id'))
            name = (request.POST.get('name') or '').strip()
            te_name = (request.POST.get('telugu_name') or '').strip()
            cat = (request.POST.get('category') or '').strip()
            season = (request.POST.get('season') or '').strip()
            dur = max(1, _to_int(request.POST.get('duration_days'), 100))
            water = request.POST.get('water_requirement') or 'Medium'
            soils = (request.POST.get('ideal_soil_types') or '').strip()
            ph_min = _to_float(request.POST.get('ideal_ph_min'), 5.5)
            ph_max = _to_float(request.POST.get('ideal_ph_max'), 7.5)
            t_min = _to_float(request.POST.get('ideal_temp_min'), 20.0)
            t_max = _to_float(request.POST.get('ideal_temp_max'), 35.0)
            r_min = _to_float(request.POST.get('ideal_rainfall_min'), 500.0)
            r_max = _to_float(request.POST.get('ideal_rainfall_max'), 1500.0)
            exp_y = _to_float(request.POST.get('expected_yield_per_acre'), 20.0)
            unit = (request.POST.get('yield_unit') or '').strip() or 'Quintals'
            guide = (request.POST.get('growing_guide') or '').strip()
            is_active = request.POST.get('is_active') == 'on'
            if cid > 0:
                execute(
                    """
                    UPDATE crop_master SET name=%s, telugu_name=%s, category=%s, season=%s, duration_days=%s,
                    water_requirement=%s, ideal_soil_types=%s, ideal_ph_min=%s, ideal_ph_max=%s,
                    ideal_temp_min=%s, ideal_temp_max=%s, ideal_rainfall_min=%s, ideal_rainfall_max=%s,
                    expected_yield_per_acre=%s, yield_unit=%s, growing_guide=%s, is_active=%s, updated_at=NOW()
                    WHERE id=%s
                    """,
                    [name, te_name, cat, season, dur, water, soils, ph_min, ph_max, t_min, t_max, r_min, r_max, exp_y, unit, guide, is_active, cid],
                )
                messages.success(request, f'Crop {name} updated.')
            elif name and cat and season:
                execute(
                    """
                    INSERT INTO crop_master (name, telugu_name, category, season, duration_days, water_requirement, ideal_soil_types, ideal_ph_min, ideal_ph_max, ideal_temp_min, ideal_temp_max, ideal_rainfall_min, ideal_rainfall_max, expected_yield_per_acre, yield_unit, growing_guide, is_active)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    [name, te_name, cat, season, dur, water, soils, ph_min, ph_max, t_min, t_max, r_min, r_max, exp_y, unit, guide, True],
                )
                messages.success(request, f'Crop {name} added to catalog.')
        elif action == 'update_rule':
            rid = _to_int(request.POST.get('rule_id'))
            execute(
                """
                UPDATE crop_recommendation_rules
                SET crop_name=%s, soil_types=%s, ph_min=%s, ph_max=%s, temp_min=%s, temp_max=%s,
                    rainfall_min=%s, rainfall_max=%s, humidity_min=%s, humidity_max=%s,
                    seasons=%s, water_availability_levels=%s, weight_soil=%s, weight_ph=%s,
                    weight_climate=%s, weight_season_water=%s, growing_requirements=%s,
                    advisory_note=%s, is_active=%s, updated_at=NOW()
                WHERE id=%s
                """,
                [
                    (request.POST.get('crop_name') or '').strip(),
                    (request.POST.get('soil_types') or '').strip(),
                    _to_float(request.POST.get('ph_min'), 5.5),
                    _to_float(request.POST.get('ph_max'), 7.5),
                    _to_float(request.POST.get('temp_min'), 20.0),
                    _to_float(request.POST.get('temp_max'), 35.0),
                    _to_float(request.POST.get('rainfall_min'), 500.0),
                    _to_float(request.POST.get('rainfall_max'), 1500.0),
                    _to_float(request.POST.get('humidity_min'), 40.0),
                    _to_float(request.POST.get('humidity_max'), 85.0),
                    (request.POST.get('seasons') or '').strip(),
                    (request.POST.get('water_availability_levels') or '').strip(),
                    _to_int(request.POST.get('weight_soil'), 25),
                    _to_int(request.POST.get('weight_ph'), 20),
                    _to_int(request.POST.get('weight_climate'), 30),
                    _to_int(request.POST.get('weight_season_water'), 25),
                    (request.POST.get('growing_requirements') or '').strip(),
                    (request.POST.get('advisory_note') or '').strip(),
                    request.POST.get('is_active') == 'on',
                    rid,
                ],
            )
            messages.success(request, 'Recommendation rule updated.')
        return redirect('admin_crops')

    crops = fetch_all('SELECT * FROM crop_master ORDER BY name ASC')
    rules = fetch_all('SELECT * FROM crop_recommendation_rules ORDER BY crop_name ASC')
    return render(request, 'admin_portal/crops.html', {'crops': crops, 'rules': rules})


@role_required('admin')
def admin_market_prices(request):
    admin_id = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action in ('create', 'update'):
            cname = (request.POST.get('crop_name') or '').strip()
            variety = (request.POST.get('variety') or '').strip() or 'Standard'
            loc = (request.POST.get('market_location') or '').strip()
            state = (request.POST.get('state') or '').strip() or 'Telangana'
            min_p = _to_float(request.POST.get('min_price_per_quintal'))
            max_p = _to_float(request.POST.get('max_price_per_quintal'))
            mod_p = _to_float(request.POST.get('modal_price_per_quintal'))
            pdate = (request.POST.get('price_date') or '').strip() or date.today().isoformat()
            src = (request.POST.get('source_label') or '').strip() or 'Admin Manual Entry'
            if max_p < min_p or not cname or not loc:
                messages.error(request, 'Invalid price range or missing crop/market name.')
            elif action == 'create':
                execute(
                    """
                    INSERT INTO market_prices (crop_name, variety, market_location, state, min_price_per_quintal, max_price_per_quintal, modal_price_per_quintal, price_date, source_label, updated_by)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s::date,%s,%s)
                    """,
                    [cname, variety, loc, state, min_p, max_p, mod_p, pdate, src, admin_id],
                )
                messages.success(request, 'Market price added.')
            else:
                pid = _to_int(request.POST.get('price_id'))
                execute(
                    """
                    UPDATE market_prices
                    SET crop_name=%s, variety=%s, market_location=%s, state=%s,
                        min_price_per_quintal=%s, max_price_per_quintal=%s, modal_price_per_quintal=%s,
                        source_label=%s, updated_by=%s, updated_at=NOW()
                    WHERE id=%s
                    """,
                    [cname, variety, loc, state, min_p, max_p, mod_p, src, admin_id, pid],
                )
                messages.success(request, 'Market price updated.')
        elif action == 'delete':
            execute('DELETE FROM market_prices WHERE id=%s', [_to_int(request.POST.get('price_id'))])
            messages.success(request, 'Market price deleted.')
        return redirect('admin_market')

    items = fetch_all('SELECT *, price_date::text AS price_date_str FROM market_prices ORDER BY price_date DESC, crop_name ASC')
    return render(request, 'admin_portal/market.html', {'items': items, 'today': date.today().isoformat()})


@role_required('admin')
def admin_schemes(request):
    admin_id = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action in ('create', 'update'):
            name = (request.POST.get('scheme_name') or '').strip()
            cat = (request.POST.get('category') or '').strip()
            descr = (request.POST.get('description') or '').strip()
            elig = (request.POST.get('eligibility_criteria') or '').strip()
            docs = (request.POST.get('required_documents') or '').strip()
            proc = (request.POST.get('application_process') or '').strip()
            web = (request.POST.get('official_website') or '').strip()
            status = request.POST.get('status') or 'Active'
            if not name or not descr or not web:
                messages.error(request, 'Scheme name, description, and official website are required.')
            elif action == 'create':
                execute(
                    """
                    INSERT INTO government_schemes (scheme_name, category, description, eligibility_criteria, required_documents, application_process, official_website, created_by)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    [name, cat, descr, elig, docs, proc, web, admin_id],
                )
                messages.success(request, 'Government scheme published.')
            else:
                sid = _to_int(request.POST.get('scheme_id'))
                execute(
                    """
                    UPDATE government_schemes
                    SET scheme_name=%s, category=%s, description=%s, eligibility_criteria=%s,
                        required_documents=%s, application_process=%s, official_website=%s,
                        status=%s, last_verified_date=CURRENT_DATE, updated_at=NOW()
                    WHERE id=%s
                    """,
                    [name, cat, descr, elig, docs, proc, web, status, sid],
                )
                messages.success(request, 'Government scheme updated.')
        elif action == 'archive':
            execute("UPDATE government_schemes SET status='Archived', updated_at=NOW() WHERE id=%s", [_to_int(request.POST.get('scheme_id'))])
            messages.success(request, 'Scheme archived.')
        elif action == 'delete':
            execute('DELETE FROM government_schemes WHERE id=%s', [_to_int(request.POST.get('scheme_id'))])
            messages.success(request, 'Scheme deleted.')
        return redirect('admin_schemes')

    schemes = fetch_all('SELECT *, last_verified_date::text AS last_verified_date_str FROM government_schemes ORDER BY id DESC')
    return render(request, 'admin_portal/schemes.html', {'schemes': schemes})


@role_required('admin')
def admin_announcements(request):
    admin_id = request.agrismart_user['id']
    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'create':
            title = (request.POST.get('title') or '').strip()
            content = (request.POST.get('content') or '').strip()
            cat = request.POST.get('category') or 'General'
            prio = request.POST.get('priority') or 'Normal'
            target = request.POST.get('target_role') or 'all'
            if title and content:
                execute_returning_id(
                    """
                    INSERT INTO announcements (title, content, category, priority, target_role, published_by, expires_at)
                    VALUES (%s,%s,%s,%s,%s,%s, NOW() + INTERVAL '30 days') RETURNING id
                    """,
                    [title, content, cat, prio, target, admin_id],
                )
                execute(
                    """
                    INSERT INTO notifications (user_id, type, title, message, link)
                    SELECT u.id, 'announcement', %s, %s, '/farmer/notifications/'
                    FROM users u JOIN roles r ON r.id=u.role_id
                    WHERE u.is_active=TRUE AND (%s = 'all' OR r.name = %s)
                    """,
                    [title, content, target, target],
                )
                messages.success(request, 'Announcement published and notifications dispatched.')
        elif action == 'delete':
            execute('DELETE FROM announcements WHERE id=%s', [_to_int(request.POST.get('announcement_id'))])
            messages.success(request, 'Announcement deleted.')
        return redirect('admin_announcements')

    announcements = fetch_all('SELECT * FROM announcements ORDER BY created_at DESC')
    return render(request, 'admin_portal/announcements.html', {'announcements': announcements})


@role_required('admin')
def admin_audit_logs(request):
    logs = fetch_all(
        'SELECT id, user_id, user_email, user_role, action, entity_type, entity_id, details, ip_address, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 100'
    )
    return render(request, 'admin_portal/audit_logs.html', {'logs': logs})


@role_required('admin')
def admin_settings(request):
    admin = request.agrismart_user
    if request.method == 'POST':
        key = (request.POST.get('setting_key') or '').strip()
        val = (request.POST.get('setting_value') or '').strip()
        desc = (request.POST.get('description') or '').strip()
        if key and val:
            execute(
                """
                INSERT INTO system_settings (setting_key, setting_value, description, updated_by, updated_at)
                VALUES (%s,%s,%s,%s,NOW())
                ON CONFLICT (setting_key) DO UPDATE SET
                    setting_value=EXCLUDED.setting_value,
                    description=CASE WHEN EXCLUDED.description <> '' THEN EXCLUDED.description ELSE system_settings.description END,
                    updated_by=EXCLUDED.updated_by, updated_at=NOW()
                """,
                [key, val, desc, admin['id']],
            )
            record_audit(admin['id'], admin['email'], 'admin', 'UPDATE_SETTING', 'system_settings', key, f'Updated setting {key}', get_client_ip(request))
            messages.success(request, f'Setting "{key}" updated.')
        return redirect('admin_settings')

    settings_list = fetch_all('SELECT setting_key, setting_value, description, updated_at FROM system_settings ORDER BY setting_key')
    return render(request, 'admin_portal/settings.html', {'settings_list': settings_list})
