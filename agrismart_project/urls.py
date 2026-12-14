from django.urls import path

from core import views_admin, views_farmer, views_public

urlpatterns = [
    # Health & uploads
    path('api/v1/health/', views_public.health_check, name='api_health'),
    path('api/v1/health', views_public.health_check),
    path('health/', views_public.health_check, name='health'),
    path('uploads/<str:filename>', views_public.serve_upload, name='serve_upload'),

    # Public routes
    path('', views_public.landing_view, name='landing'),
    path('login/', views_public.login_view, name='login'),
    path('register/', views_public.register_view, name='register'),
    path('logout/', views_public.logout_view, name='logout'),
    path('language/switch/', views_public.switch_language_view, name='switch_language'),
    path('privacy/', views_public.privacy_view, name='privacy'),
    path('terms/', views_public.terms_view, name='terms'),

    # Farmer portal
    path('farmer/dashboard/', views_farmer.farmer_dashboard, name='farmer_dashboard'),
    path('farmer/lands/', views_farmer.lands_view, name='farmer_lands'),
    path('farmer/crops/', views_farmer.crops_view, name='farmer_crops'),
    path('farmer/recommendations/', views_farmer.recommendations_view, name='farmer_recommendations'),
    path('farmer/weather/', views_farmer.weather_view, name='farmer_weather'),
    path('farmer/irrigation/', views_farmer.irrigation_view, name='farmer_irrigation'),
    path('farmer/crop-health/', views_farmer.crop_health_view, name='farmer_crop_health'),
    path('farmer/market-prices/', views_farmer.market_prices_view, name='farmer_market_prices'),
    path('farmer/finance/', views_farmer.finance_view, name='farmer_finance'),
    path('farmer/schemes/', views_farmer.schemes_view, name='farmer_schemes'),
    path('farmer/notifications/', views_farmer.notifications_view, name='farmer_notifications'),
    path('farmer/reports/', views_farmer.reports_view, name='farmer_reports'),
    path('farmer/profile/', views_farmer.profile_view, name='farmer_profile'),

    # Admin portal
    path('admin/dashboard/', views_admin.admin_dashboard, name='admin_dashboard'),
    path('admin/farmers/', views_admin.admin_farmers, name='admin_farmers'),
    path('admin/crops/', views_admin.admin_crops_rules, name='admin_crops'),
    path('admin/market-prices/', views_admin.admin_market_prices, name='admin_market'),
    path('admin/schemes/', views_admin.admin_schemes, name='admin_schemes'),
    path('admin/announcements/', views_admin.admin_announcements, name='admin_announcements'),
    path('admin/audit-logs/', views_admin.admin_audit_logs, name='admin_audit_logs'),
    path('admin/settings/', views_admin.admin_settings, name='admin_settings'),
    path('admin/reports/', views_farmer.reports_view, name='admin_reports'),
]
