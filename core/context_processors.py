from .auth import get_current_user
from .db import fetch_scalar
from .i18n import get_translations
from .services import ensure_schema_and_seed


def agrismart_context(request):
    ensure_schema_and_seed()
    user = getattr(request, 'agrismart_user', None) or get_current_user(request)
    lang = request.session.get('lang') or (user['preferred_language'] if user else 'en')
    if lang not in ('en', 'te'):
        lang = 'en'
    theme = request.COOKIES.get('agrismart_theme', 'light')
    if theme not in ('light', 'dark'):
        theme = 'light'

    unread_count = 0
    if user:
        try:
            unread_count = int(
                fetch_scalar(
                    'SELECT COUNT(*) FROM notifications WHERE user_id = %s AND is_read = FALSE',
                    [user['id']],
                    0,
                )
                or 0
            )
        except Exception:
            unread_count = 0

    return {
        'current_user': user,
        'lang': lang,
        't': get_translations(lang),
        'theme': theme,
        'unread_count': unread_count,
    }
