from functools import wraps
from typing import Callable

import bcrypt
from django.contrib import messages
from django.shortcuts import redirect

from .db import fetch_one


def hash_password(raw_password: str) -> str:
    return bcrypt.hashpw(raw_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(raw_password: str, stored_hash: str) -> bool:
    try:
        return bcrypt.checkpw(raw_password.encode('utf-8'), stored_hash.encode('utf-8'))
    except Exception:
        return False


def get_client_ip(request) -> str:
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '')


def get_current_user(request):
    user_id = request.session.get('user_id')
    if not user_id:
        return None
    user = fetch_one(
        """
        SELECT u.id, u.full_name, u.email, u.phone, u.preferred_language, u.is_active, r.name AS role
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.id = %s
        """,
        [user_id],
    )
    if not user or not user['is_active']:
        request.session.flush()
        return None
    return user


def role_required(*allowed_roles: str) -> Callable:
    def decorator(view_func: Callable) -> Callable:
        @wraps(view_func)
        def wrapper(request, *args, **kwargs):
            user = get_current_user(request)
            if not user:
                messages.warning(request, 'Please sign in to continue.')
                return redirect('login')
            if allowed_roles and user['role'] not in allowed_roles:
                messages.error(request, 'You do not have permission to access that section.')
                return redirect('admin_dashboard' if user['role'] == 'admin' else 'farmer_dashboard')
            request.agrismart_user = user
            return view_func(request, *args, **kwargs)
        return wrapper
    return decorator
