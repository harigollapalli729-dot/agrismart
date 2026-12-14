import os
import time
from pathlib import Path

from django.conf import settings
from django.contrib import messages
from django.http import FileResponse, Http404, JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone

from .auth import get_client_ip, get_current_user, hash_password, verify_password
from .db import execute, execute_returning_id, fetch_all, fetch_one, fetch_scalar
from .services import create_notification, ensure_schema_and_seed, record_audit


def save_uploaded_image(uploaded_file, user_id: int, entity_type: str = 'general') -> str:
    """Validate and save an uploaded image file, returning its /uploads/... URL."""
    if not uploaded_file:
        return ''
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if uploaded_file.size > max_bytes:
        raise ValueError(f'File exceeds maximum {settings.MAX_UPLOAD_MB} MB limit')
    ext = Path(uploaded_file.name).suffix.lower()
    if ext not in ('.jpg', '.jpeg', '.png', '.webp', '.gif'):
        raise ValueError('Only image files (.jpg, .jpeg, .png, .webp, .gif) are allowed')

    os.makedirs(settings.MEDIA_ROOT, exist_ok=True)
    stored_name = f'{user_id}_{time.time_ns()}{ext}'
    dst = Path(settings.MEDIA_ROOT) / stored_name
    with open(dst, 'wb') as out:
        for chunk in uploaded_file.chunks():
            out.write(chunk)

    rel_url = f'/uploads/{stored_name}'
    mime_type = uploaded_file.content_type or f"image/{ext.lstrip('.')}"
    try:
        execute(
            """
            INSERT INTO uploaded_files (user_id, original_name, stored_name, mime_type, size_bytes, relative_path, entity_type)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            [user_id, uploaded_file.name, stored_name, mime_type, uploaded_file.size, rel_url, entity_type],
        )
    except Exception:
        pass
    return rel_url


def health_check(request):
    ensure_schema_and_seed()
    try:
        fetch_scalar('SELECT 1')
        return JsonResponse({
            'status': 'ok',
            'service': 'AgriSmart Django API',
            'database': 'connected',
            'timestamp': timezone.now().isoformat(),
        })
    except Exception:
        return JsonResponse({
            'status': 'degraded',
            'database': 'unreachable',
            'timestamp': timezone.now().isoformat(),
        }, status=503)


def serve_upload(request, filename: str):
    safe_name = os.path.basename(filename)
    file_path = Path(settings.MEDIA_ROOT) / safe_name
    if not file_path.is_file():
        raise Http404('File not found')
    return FileResponse(open(file_path, 'rb'))


def landing_view(request):
    ensure_schema_and_seed()
    crops = fetch_all(
        """
        SELECT id, name, telugu_name, category, season, duration_days, water_requirement,
               ideal_soil_types, expected_yield_per_acre, yield_unit, growing_guide
        FROM crop_master WHERE is_active = TRUE ORDER BY id ASC
        """
    )
    stats = {
        'registered_farmers': fetch_scalar(
            "SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='farmer'", default=0
        ),
        'active_schemes': fetch_scalar(
            "SELECT COUNT(*) FROM government_schemes WHERE status='Active'", default=0
        ),
        'supported_crops': fetch_scalar(
            'SELECT COUNT(*) FROM crop_master WHERE is_active=TRUE', default=0
        ),
    }
    return render(request, 'public/landing.html', {'crops': crops, 'stats': stats})


def login_view(request):
    ensure_schema_and_seed()
    existing = get_current_user(request)
    if existing:
        return redirect('admin_dashboard' if existing['role'] == 'admin' else 'farmer_dashboard')

    if request.method == 'POST':
        email = (request.POST.get('email') or '').strip().lower()
        password = request.POST.get('password') or ''
        if not email or not password:
            messages.error(request, 'Email and password are required.')
            return render(request, 'public/login.html', {'email': email})

        user = fetch_one(
            """
            SELECT u.id, u.full_name, u.email, u.phone, u.password_hash, r.name AS role, u.preferred_language, u.is_active
            FROM users u
            JOIN roles r ON r.id = u.role_id
            WHERE u.email = %s
            """,
            [email],
        )
        if not user or not verify_password(password, user['password_hash']):
            messages.error(request, 'Invalid email or password.')
            return render(request, 'public/login.html', {'email': email})

        if not user['is_active']:
            messages.error(request, 'Your account is deactivated. Please contact an administrator.')
            return render(request, 'public/login.html', {'email': email})

        execute('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = %s', [user['id']])
        record_audit(user['id'], email, user['role'], 'LOGIN', 'users', str(user['id']), 'User signed in', get_client_ip(request))

        request.session['user_id'] = user['id']
        request.session['lang'] = user['preferred_language']
        messages.success(request, f"Welcome back, {user['full_name']}!")
        return redirect('admin_dashboard' if user['role'] == 'admin' else 'farmer_dashboard')

    return render(request, 'public/login.html')


def register_view(request):
    ensure_schema_and_seed()
    if request.method == 'POST':
        full_name = (request.POST.get('full_name') or '').strip()
        email = (request.POST.get('email') or '').strip().lower()
        phone = (request.POST.get('phone') or '').strip()
        password = request.POST.get('password') or ''
        lang = 'te' if request.POST.get('preferred_language') == 'te' else 'en'
        village = (request.POST.get('village') or '').strip()
        mandal = (request.POST.get('mandal') or '').strip()
        district = (request.POST.get('district') or '').strip()
        state = (request.POST.get('state') or '').strip() or 'Telangana'
        farming_type = (request.POST.get('farming_type') or '').strip() or 'Mixed Farming'
        primary_crops = (request.POST.get('primary_crops') or '').strip()
        try:
            exp_years = max(0, int(request.POST.get('experience_years') or 0))
        except ValueError:
            exp_years = 0

        if len(full_name) < 2 or '@' not in email or len(password) < 6:
            messages.error(request, 'Please enter a valid name, email, and password (at least 6 characters).')
            return render(request, 'public/register.html', {'form': request.POST})

        if fetch_scalar('SELECT EXISTS(SELECT 1 FROM users WHERE email=%s)', [email]):
            messages.error(request, 'An account with this email already exists.')
            return render(request, 'public/register.html', {'form': request.POST})

        farmer_role_id = fetch_scalar("SELECT id FROM roles WHERE name='farmer'")
        if not farmer_role_id:
            messages.error(request, 'Role configuration missing.')
            return render(request, 'public/register.html', {'form': request.POST})

        pw_hash = hash_password(password)
        uid = execute_returning_id(
            """
            INSERT INTO users (role_id, full_name, email, phone, password_hash, preferred_language)
            VALUES (%s, %s, %s, %s, %s, %s) RETURNING id
            """,
            [farmer_role_id, full_name, email, phone, pw_hash, lang],
        )
        execute(
            """
            INSERT INTO farmer_profiles (user_id, village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 17.3850, 78.4867)
            """,
            [uid, village, mandal, district, state, exp_years, primary_crops, farming_type],
        )
        create_notification(
            uid,
            'system',
            'Welcome to AgriSmart!',
            'Start by adding your agricultural fields and running a crop suitability check.',
            '/farmer/lands/',
        )
        record_audit(uid, email, 'farmer', 'REGISTER', 'users', str(uid), 'New farmer registered', get_client_ip(request))

        request.session['user_id'] = uid
        request.session['lang'] = lang
        messages.success(request, 'Registration successful! Welcome to AgriSmart.')
        return redirect('farmer_dashboard')

    return render(request, 'public/register.html')


def logout_view(request):
    request.session.flush()
    messages.info(request, 'You have been signed out.')
    return redirect('login')


def switch_language_view(request):
    current = request.session.get('lang', 'en')
    new_lang = 'te' if current == 'en' else 'en'
    request.session['lang'] = new_lang
    user = get_current_user(request)
    if user:
        execute('UPDATE users SET preferred_language=%s, updated_at=NOW() WHERE id=%s', [new_lang, user['id']])
    next_url = request.META.get('HTTP_REFERER') or '/'
    return redirect(next_url)


def privacy_view(request):
    return render(request, 'public/legal.html', {'page_title': 'Privacy Policy', 'doc_type': 'privacy'})


def terms_view(request):
    return render(request, 'public/legal.html', {'page_title': 'Terms of Use', 'doc_type': 'terms'})
