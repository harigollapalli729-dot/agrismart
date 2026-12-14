from django.test import Client, SimpleTestCase

from core.services import build_agri_advisories, evaluate_crop_rules


class RecommendationAndWeatherUnitTests(SimpleTestCase):
    def test_evaluate_crop_rules_paddy_top_match(self):
        rules = [
            {
                'crop_name': 'Paddy',
                'soil_types': 'Alluvial,Clay,Loamy',
                'ph_min': 5.5,
                'ph_max': 7.0,
                'temp_min': 22.0,
                'temp_max': 35.0,
                'rainfall_min': 1000.0,
                'rainfall_max': 2200.0,
                'humidity_min': 65.0,
                'humidity_max': 95.0,
                'seasons': 'Kharif,Rabi',
                'water_availability_levels': 'High,Moderate',
                'weight_soil': 25,
                'weight_ph': 20,
                'weight_climate': 30,
                'weight_season_water': 25,
                'growing_requirements': 'Maintain standing water.',
                'is_active': True,
            },
            {
                'crop_name': 'Groundnut',
                'soil_types': 'Sandy Loam,Red',
                'ph_min': 5.8,
                'ph_max': 7.0,
                'temp_min': 22.0,
                'temp_max': 34.0,
                'rainfall_min': 450.0,
                'rainfall_max': 900.0,
                'humidity_min': 35.0,
                'humidity_max': 80.0,
                'seasons': 'Kharif,Rabi',
                'water_availability_levels': 'Low,Moderate',
                'weight_soil': 25,
                'weight_ph': 20,
                'weight_climate': 30,
                'weight_season_water': 25,
                'growing_requirements': 'Well-drained soil.',
                'is_active': True,
            },
        ]
        res = evaluate_crop_rules(
            {
                'soil_type': 'Alluvial',
                'soil_ph': 6.4,
                'temperature_c': 28.0,
                'rainfall_mm': 1400.0,
                'humidity_pct': 78.0,
                'season': 'Kharif',
                'water_availability': 'High',
            },
            rules,
        )
        self.assertEqual(res[0]['crop_name'], 'Paddy')
        self.assertGreaterEqual(res[0]['score'], 95.0)
        self.assertEqual(res[0]['suitability'], 'Highly Suitable')

    def test_build_agri_advisories_alerts(self):
        alerts, advisories = build_agri_advisories(
            39.5, 82.0, 75.0, 28.0, [{'rain_probability_pct': 70.0}] * 3
        )
        self.assertGreaterEqual(len(alerts), 3)
        self.assertGreaterEqual(len(advisories), 2)


class AgriSmartIntegrationTests(SimpleTestCase):
    databases = {'default'}

    def test_public_auth_rbac_and_pages(self):
        client = Client()

        # 1. Health endpoint
        resp = client.get('/api/v1/health/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()['status'], 'ok')

        # 2. Landing & login pages
        self.assertEqual(client.get('/').status_code, 200)
        self.assertEqual(client.get('/login/').status_code, 200)
        self.assertEqual(client.get('/register/').status_code, 200)

        # 3. Unauthenticated protected route redirects to login
        resp = client.get('/farmer/dashboard/')
        self.assertEqual(resp.status_code, 302)
        self.assertIn('/login/', resp['Location'])

        # 4. Farmer login & dashboard
        resp = client.post('/login/', {'email': 'ravi.farmer@agrismart.in', 'password': 'Farmer@123'})
        self.assertEqual(resp.status_code, 302)
        self.assertIn('/farmer/dashboard/', resp['Location'])
        self.assertEqual(client.get('/farmer/dashboard/').status_code, 200)

        # 5. RBAC: Farmer blocked from admin dashboard
        resp = client.get('/admin/dashboard/')
        self.assertEqual(resp.status_code, 302)
        self.assertIn('/farmer/dashboard/', resp['Location'])

        # 6. Farmer modules render cleanly
        for path in (
            '/farmer/lands/',
            '/farmer/crops/',
            '/farmer/recommendations/',
            '/farmer/weather/',
            '/farmer/irrigation/',
            '/farmer/crop-health/',
            '/farmer/market-prices/',
            '/farmer/finance/',
            '/farmer/schemes/',
            '/farmer/notifications/',
            '/farmer/reports/',
            '/farmer/reports/?type=crop_production&format=csv',
            '/farmer/profile/',
        ):
            r = client.get(path)
            self.assertEqual(r.status_code, 200, f'Expected 200 for {path}, got {r.status_code}')

        # 7. Admin login & admin pages
        client.get('/logout/')
        resp = client.post('/login/', {'email': 'admin@agrismart.in', 'password': 'Admin@123'})
        self.assertEqual(resp.status_code, 302)
        self.assertIn('/admin/dashboard/', resp['Location'])
        for path in (
            '/admin/dashboard/',
            '/admin/farmers/',
            '/admin/crops/',
            '/admin/market-prices/',
            '/admin/schemes/',
            '/admin/announcements/',
            '/admin/audit-logs/',
            '/admin/settings/',
        ):
            r = client.get(path)
            self.assertEqual(r.status_code, 200, f'Expected 200 for {path}, got {r.status_code}')

        # 8. Telugu language switch & recommendation POST
        client.get('/logout/')
        client.post('/login/', {'email': 'ravi.farmer@agrismart.in', 'password': 'Farmer@123'})
        r = client.post('/farmer/recommendations/', {
            'soil_type': 'Black',
            'soil_ph': '7.2',
            'temperature_c': '29',
            'rainfall_mm': '850',
            'humidity_pct': '62',
            'season': 'Kharif',
            'water_availability': 'Moderate',
        })
        self.assertEqual(r.status_code, 200)
        self.assertIn(b'Evaluated Suitability Ranking', r.content)
