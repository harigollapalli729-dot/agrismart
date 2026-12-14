from django.test.runner import DiscoverRunner


class ExistingDBTestRunner(DiscoverRunner):
    """Run tests against the configured PostgreSQL database without CREATE/DROP DATABASE."""

    def setup_databases(self, **kwargs):
        return []

    def teardown_databases(self, old_config, **kwargs):
        return None
