from django.urls import path
from . import views

app_name = 'dashboard'

urlpatterns = [
    path('quick-actions/', views.quick_actions, name='quick_actions'),
    path('revenue-chart/', views.revenue_chart, name='revenue_chart'),
    path('sales-trend/', views.sales_trend, name='sales_trend'),
    path('inventory-distribution/', views.inventory_distribution, name='inventory_distribution'),
]
