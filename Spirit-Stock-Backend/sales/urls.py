from django.urls import path
from .views import (
    ItemSalesListCreateView,
    ItemSalesDetailView,
    bulk_delete_sales_records,
    daily_sales_summary,
    export_daily_sales_pdf,
    export_daily_sales_excel,
    export_sales_excel,
)

urlpatterns = [
    path('daily-sales/', ItemSalesListCreateView.as_view(), name='item-sales-list-create'),
    path('daily-sales/<int:id>/', ItemSalesDetailView.as_view(), name='item-sales-detail'),

    path('delete-sales/bulk/', bulk_delete_sales_records, name='bulk-delete-sales'),
    path('daily-sales-summary/', daily_sales_summary, name='daily-sales-summary'),
    path('export-pdf/', export_daily_sales_pdf, name='export-daily-sales-pdf'),
    path('export-excel/', export_daily_sales_excel, name='export-daily-sales-excel'),
    path('export-excel-general/', export_sales_excel, name='export-sales-excel'),

]
