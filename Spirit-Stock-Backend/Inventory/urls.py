from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import InventoryViewSet, ProductTypeViewSet, ProductFlavorViewSet

router = DefaultRouter()
router.register(r'inventories', InventoryViewSet, basename='inventory')
router.register(r'product-types', ProductTypeViewSet, basename='product-type')
router.register(r'product-flavors', ProductFlavorViewSet, basename='product-flavor')

urlpatterns = [
    path('', include(router.urls)),
]