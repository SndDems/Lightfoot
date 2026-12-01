from django.apps import AppConfig


class StaysConfig(AppConfig):
    name = "stays"

    def ready(self):
        from . import signals  # noqa: F401  (connects the search cache invalidation)
