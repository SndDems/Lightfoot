from django.contrib.admin.apps import AdminConfig


class LightfootAdminConfig(AdminConfig):
    """Replaces django.contrib.admin so `admin.site` is Lightfoot's site."""

    default_site = "config.admin_site.LightfootAdminSite"
