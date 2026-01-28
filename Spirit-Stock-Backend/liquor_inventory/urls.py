from django.contrib import admin
from django.urls import path, include
from django.views.generic import TemplateView
from rest_framework import routers
from Inventory.views import InventoryViewSet
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView

# Router setup (for Inventory only)
router = routers.DefaultRouter()
router.register(r'inventory', InventoryViewSet)

urlpatterns = [
    # Static homepage
    path('', TemplateView.as_view(template_name='index.html'), name='homepage'),

    path('admin/', admin.site.urls),

    # DRF ViewSets (Inventory only, for backward compatibility)
    path('api/', include(router.urls)),

    # Inventory app endpoints (includes product-types, product-flavors, etc.)
    path('api/', include('Inventory.urls')),

    # Auth API endpoints
    path('api/auth/', include('Auth.urls')),  # Includes all auth endpoints (register, login, logout, etc.)
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),  # JWT token refresh

    # Sales app URLs
    path('api/sales/', include('sales.urls')),

    # Dashboard app URLs
    path('api/dashboard/', include('dashboard.urls')),

]

# Serve media files during development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)