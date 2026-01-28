"""
PDF Export Service for Sales Data

This module provides comprehensive PDF export functionality for sales data with
professional formatting and category-wise summaries.

Features:
- High-quality PDF generation using xhtml2pdf
- Professional styling with company branding
- Category-wise breakdown and summaries
- Detailed sales metrics and calculations
- Clean and readable layout
"""

import io
import logging
from datetime import date
from decimal import Decimal
from typing import Dict, Any, Optional

from django.http import HttpResponse
from django.template.loader import render_to_string
from django.utils import timezone
from xhtml2pdf import pisa

from .models import ItemSales
from Inventory.models import Inventory

logger = logging.getLogger(__name__)


class SalesPDFExportService:
    """
    Service class for generating professional PDF reports of sales data.
    
    This service provides methods to generate comprehensive PDF reports with:
    - Daily sales summaries
    - Category-wise breakdowns
    - Professional formatting
    - Company branding
    """
    
    def __init__(self):
        """Initialize the PDF export service."""
        self.css_styles = self._get_css_styles()
    
    def generate_daily_sales_pdf(self, target_date: date = None, company_name: str = None) -> HttpResponse:
        """
        Generate a comprehensive daily sales PDF report.
        
        Args:
            target_date: Date for which to generate the report (defaults to today)
            company_name: Name of the company for branding (required)
            
        Returns:
            HttpResponse with PDF content
            
        Raises:
            Exception: If PDF generation fails or company_name is missing
        """
        if target_date is None:
            target_date = date.today()
        
        if not company_name:
            raise ValueError("company_name is required for PDF generation")
        
        try:
            # Generate the sales data
            sales_data = self._get_daily_sales_data(target_date)
            
            # Prepare context for template
            context = {
                'date': target_date,
                'company_name': company_name,
                'generation_date': timezone.now(),
                'sales_data': sales_data,
                'css_styles': self.css_styles,
            }
            
            # Generate HTML from template
            html_content = self._render_pdf_template(context)
            
            # Convert HTML to PDF
            pdf_response = self._generate_pdf_response(html_content, target_date)
            
            logger.info(f"Successfully generated PDF report for date: {target_date}")
            return pdf_response
            
        except Exception as e:
            logger.error(f"Failed to generate PDF report for {target_date}: {str(e)}")
            raise Exception(f"PDF generation failed: {str(e)}")
    
    def _get_daily_sales_data(self, target_date: date) -> Dict[str, Any]:
        """
        Retrieve and process daily sales data for PDF generation.
        
        Args:
            target_date: Date for which to retrieve sales data
            
        Returns:
            Dictionary containing processed sales data
        """
        # Get all sales records for the target date
        sales_records = ItemSales.objects.filter(date=target_date).select_related().order_by('category', 'product')
        
        # Get inventory codes for efficient variant lookup
        inventory_codes = list(sales_records.values_list('code', flat=True).distinct())
        
        # Build inventory and variant lookup dictionaries
        inventory_data = {}
        variant_data = {}
        
        if inventory_codes:
            inventories = Inventory.objects.filter(
                code__in=inventory_codes
            ).select_related('type', 'flavor').prefetch_related('variants')
            
            for inv in inventories:
                inventory_data[inv.code] = {
                    'type': inv.type.name if inv.type else None,
                    'flavor': inv.flavor.name if inv.flavor else None,
                }
                
                variant_data[inv.code] = {
                    variant.size: {
                        'stock': variant.stock,
                        'price': variant.price,
                        'cost_price': variant.cost_price or Decimal('0')
                    }
                    for variant in inv.variants.all()
                }
        
        # Process sales by category
        categories = ["Liquor", "Beer", "Country Liquor"]
        category_data = {}
        grand_totals = self._initialize_totals()
        
        for category in categories:
            category_sales = sales_records.filter(category=category)
            category_summary = self._process_category_sales(category_sales, variant_data)
            category_data[category] = category_summary
            
                    # Add to grand totals
        for key in grand_totals:
            if key in category_summary['totals']:
                # Convert float to Decimal for consistent arithmetic
                if isinstance(category_summary['totals'][key], float):
                    grand_totals[key] += Decimal(str(category_summary['totals'][key]))
                else:
                    grand_totals[key] += category_summary['totals'][key]
        
        # Calculate summary metrics - convert to float for template rendering
        summary_metrics = {
            'total_sales_value': float(grand_totals['sales_value_total']),
            'total_profit': float(grand_totals['profit_total']),
            'total_items_sold': float(grand_totals['withdrawn_count']),
            'total_items_received': float(grand_totals['received_count']),
            'opening_stock_value': float(grand_totals['opening_stock_amount']),
            'closing_stock_value': float(grand_totals['closing_amount']),
        }
        
        # Calculate KPI metrics
        if summary_metrics['total_sales_value'] > 0:
            summary_metrics['profit_margin_percentage'] = (summary_metrics['total_profit'] / summary_metrics['total_sales_value']) * 100
        else:
            summary_metrics['profit_margin_percentage'] = 0.0
            
        if summary_metrics['opening_stock_value'] > 0:
            summary_metrics['inventory_turnover_ratio'] = summary_metrics['total_items_sold'] / summary_metrics['opening_stock_value']
        else:
            summary_metrics['inventory_turnover_ratio'] = 0.0
            
        if summary_metrics['total_items_sold'] > 0:
            summary_metrics['average_sale_value'] = summary_metrics['total_sales_value'] / summary_metrics['total_items_sold']
        else:
            summary_metrics['average_sale_value'] = 0.0
            
        if summary_metrics['opening_stock_value'] > 0:
            summary_metrics['stock_movement_ratio'] = summary_metrics['total_items_sold'] / summary_metrics['opening_stock_value']
        else:
            summary_metrics['stock_movement_ratio'] = 0.0
        
        # Convert grand_totals to float for template rendering
        grand_totals_float = {k: float(v) for k, v in grand_totals.items()}
        
        return {
            'has_data': bool(sales_records.exists()),
            'categories': category_data,
            'grand_totals': grand_totals_float,
            'summary_metrics': summary_metrics,
            'record_count': sales_records.count(),
        }
    
    def _process_category_sales(self, category_sales, variant_data: Dict) -> Dict[str, Any]:
        """
        Process sales data for a specific category.
        
        Args:
            category_sales: QuerySet of sales records for the category
            variant_data: Dictionary containing variant pricing information
            
        Returns:
            Dictionary containing category sales summary
        """
        items = []
        totals = self._initialize_totals()
        
        for sale in category_sales:
            variants = variant_data.get(sale.code, {})
            item_data = self._process_sale_item(sale, variants)
            items.append(item_data)
            
            # Add to category totals
            for key in totals:
                if key in item_data:
                    # Convert float to Decimal for consistent arithmetic
                    if isinstance(item_data[key], float):
                        totals[key] += Decimal(str(item_data[key]))
                    else:
                        totals[key] += item_data[key]
        
        # Convert totals to float for template rendering
        totals_float = {k: float(v) for k, v in totals.items()}
        
        return {
            'items': items,
            'totals': totals_float,
            'item_count': len(items),
        }
    
    def _process_sale_item(self, sale: ItemSales, variants: Dict) -> Dict[str, Any]:
        """
        Process individual sale item and calculate metrics.
        
        Args:
            sale: ItemSales instance
            variants: Dictionary containing variant information
            
        Returns:
            Dictionary containing item metrics
        """
        item_metrics = self._initialize_totals()
        variant_details = []
        
        # Define expected sizes for each category
        expected_sizes = {
            'Liquor': ['2L', 'L', 'F', 'H', 'N', '90', '60'],
            'Beer': ['650', '550', '350'],
            'Country Liquor': ['F', 'N', '90']
        }
        
        # Get category and expected sizes
        category = sale.category
        sizes_to_check = expected_sizes.get(category, [])
        
        # Process each expected size for the category
        for size in sizes_to_check:
            # Check if this size exists in variants
            if size in variants:
                variant_info = variants[size]
                stock = Decimal(variant_info['stock'])
                price = Decimal(variant_info['price'])
                cost = Decimal(variant_info['cost_price'])
                
                # Get quantities
                opening_qty = Decimal(sale.opening_stock.get(size, 0))
                received_qty = Decimal(sale.received_stock.get(size, 0))
                withdrawn_qty = Decimal(sale.withdrawn_stock.get(size, 0))
                closing_qty = stock
                
                # Calculate amounts
                opening_amount = price * opening_qty
                received_amount = price * received_qty
                withdrawn_amount = price * withdrawn_qty
                closing_amount = price * closing_qty
                profit_amount = (price - cost) * withdrawn_qty
                
                # Add to item totals
                item_metrics['opening_stock_count'] += opening_qty
                item_metrics['opening_stock_amount'] += opening_amount
                item_metrics['received_count'] += received_qty
                item_metrics['received_amount'] += received_amount
                item_metrics['withdrawn_count'] += withdrawn_qty
                item_metrics['withdrawn_amount'] += withdrawn_amount
                item_metrics['closing_stock_count'] += closing_qty
                item_metrics['closing_amount'] += closing_amount
                item_metrics['sales_value_total'] += withdrawn_amount
                item_metrics['profit_total'] += profit_amount
            else:
                # Size doesn't exist, use default values
                opening_qty = 0
                received_qty = 0
                withdrawn_qty = 0
                closing_qty = 0
                price = 0
                cost = 0
                opening_amount = 0
                received_amount = 0
                withdrawn_amount = 0
                closing_amount = 0
                profit_amount = 0
            
            # Always add variant detail (even with zero values)
            variant_details.append({
                'size': size,
                'opening_qty': float(opening_qty),
                'received_qty': float(received_qty),
                'withdrawn_qty': float(withdrawn_qty),
                'closing_qty': float(closing_qty),
                'price': float(price),
                'withdrawn_amount': float(withdrawn_amount),
                'profit_amount': float(profit_amount),
            })
        
        # Keep as Decimal for calculations, convert to float only for template display
        # Convert item_metrics to float for template rendering
        item_metrics_float = {k: float(v) for k, v in item_metrics.items()}
        
        return {
            'code': sale.code,
            'product': sale.product,
            'category': sale.category,
            'variant_details': variant_details,
            **item_metrics_float
        }
    
    def _initialize_totals(self) -> Dict[str, Decimal]:
        """Initialize totals dictionary with zero values."""
        return {
            'opening_stock_count': Decimal('0'),
            'opening_stock_amount': Decimal('0.00'),
            'received_count': Decimal('0'),
            'received_amount': Decimal('0.00'),
            'withdrawn_count': Decimal('0'),
            'withdrawn_amount': Decimal('0.00'),
            'closing_stock_count': Decimal('0'),
            'closing_amount': Decimal('0.00'),
            'sales_value_total': Decimal('0.00'),
            'profit_total': Decimal('0.00'),
        }
    
    def _render_pdf_template(self, context: Dict[str, Any]) -> str:
        """
        Render the PDF template with the provided context.
        
        Args:
            context: Template context data
            
        Returns:
            Rendered HTML string
        """
        template_name = 'sales/daily_sales_pdf.html'
        return render_to_string(template_name, context)
    
    def _generate_pdf_response(self, html_content: str, target_date: date) -> HttpResponse:
        """
        Generate PDF response from HTML content.
        
        Args:
            html_content: Rendered HTML content
            target_date: Date for filename generation
            
        Returns:
            HttpResponse with PDF content
        """
        # Create a BytesIO buffer to receive PDF data
        result = io.BytesIO()
        
        # Generate PDF with enhanced Unicode support
        pdf_status = pisa.CreatePDF(
            html_content, 
            dest=result,
            encoding='utf-8',
            show_error_as_pdf=True,
            default_font_size=11
        )
        
        if pdf_status.err:
            raise Exception("Error occurred while generating PDF")
        
        # Create HTTP response
        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="daily_sales_report_{target_date.strftime("%Y_%m_%d")}.pdf"'
        response.write(result.getvalue())
        result.close()
        
        return response
    
    def _get_css_styles(self) -> str:
        """
        Return CSS styles for PDF formatting.
        
        Returns:
            CSS styles as string
        """
        return """
        <style>
            @page {
                size: A4;
                margin: 1.5cm 1cm 2cm 1cm;
                @frame header_frame {
                    -pdf-frame-content: header_content;
                    left: 1cm; width: 19cm; top: 0.5cm; height: 1cm;
                }
                @frame footer_frame {
                    -pdf-frame-content: footer_content;
                    left: 1cm; width: 19cm; top: 26.5cm; height: 1cm;
                }
            }
            
            body {
                font-family: 'DejaVu Sans', 'Arial Unicode MS', 'Liberation Sans', Arial, sans-serif;
                font-size: 11px;
                line-height: 1.4;
                color: #333;
                margin: 0;
                padding: 0;
            }
            
            /* Value styling for better readability */
            .summary-value, .payout-value, .total-value {
                font-weight: bold;
                color: #2c3e50;
            }
            
            /* Page break styling for PDF */
            .page-break {
                page-break-before: always;
                height: 0;
                margin: 0;
                padding: 0;
            }
            
            /* Ensure category sections start on new pages */
            .category-section {
                page-break-inside: avoid;
            }
            
            .header {
                text-align: center;
                border-bottom: 2px solid #2c3e50;
                padding-bottom: 15px;
                margin-bottom: 25px;
            }
            
            .main-title {
                margin-bottom: 20px;
            }
            
            .sales-report-title {
                font-size: 32px;
                font-weight: 300;
                color: #1a252f;
                margin: 0;
                padding: 0;
                letter-spacing: 2px;
                text-transform: uppercase;
                border-bottom: 3px solid #3498db;
                padding-bottom: 15px;
                margin-bottom: 8px;
            }
            
            .company-name {
                font-size: 18px;
                font-weight: 600;
                color: #2c3e50;
                margin-bottom: 8px;
            }
            
            .report-subtitle {
                font-size: 13px;
                color: #7f8c8d;
                margin-bottom: 20px;
                font-weight: 300;
                letter-spacing: 1px;
                margin-top: 0;
                text-transform: uppercase;
                font-style: italic;
            }
            
            .report-date {
                font-size: 12px;
                color: #7f8c8d;
            }
            
            .summary-section {
                background-color: #ecf0f1;
                padding: 15px;
                border-radius: 5px;
                margin-bottom: 20px;
                border-left: 4px solid #3498db;
            }
            
            .summary-title {
                font-size: 14px;
                font-weight: bold;
                color: #2c3e50;
                margin-bottom: 10px;
            }
            
            .summary-grid {
                display: table;
                width: 100%;
            }
            
            .summary-row {
                display: table-row;
            }
            
            .summary-cell {
                display: table-cell;
                padding: 5px 10px;
                border-bottom: 1px solid #bdc3c7;
            }
            
            .summary-label {
                font-weight: bold;
                width: 40%;
            }
            
            .summary-value {
                text-align: right;
                color: #27ae60;
                font-weight: bold;
            }
            
            .category-section {
                margin-bottom: 30px;
                page-break-inside: avoid;
            }
            
            /* Category Header Row */
            .category-header-row {
                display: table;
                width: 100%;
                margin-bottom: 15px;
            }
            
            .category-icon-title {
                display: table-cell;
                vertical-align: middle;
                width: 60%;
            }
            
            .category-icon {
                display: inline-block;
                width: 25px;
                height: 25px;
                background-color: #9b59b6;
                color: white;
                text-align: center;
                line-height: 25px;
                border-radius: 50%;
                font-weight: bold;
                margin-right: 10px;
            }
            
            .category-liquor {
                background-color: #9b59b6 !important;
            }
            
            .category-beer {
                background-color: #f39c12 !important;
            }
            
            .category-countryliquor {
                background-color: #27ae60 !important;
            }
            
            .category-title {
                font-size: 16px;
                font-weight: bold;
                color: #2c3e50;
                margin-right: 10px;
            }
            
            .record-count {
                font-size: 12px;
                color: #7f8c8d;
            }
            
            .category-summary-inline {
                display: table-cell;
                vertical-align: middle;
                text-align: right;
                width: 40%;
            }
            
            .summary-item {
                display: inline-block;
                margin-left: 15px;
                font-size: 12px;
                font-weight: bold;
                color: #2c3e50;
            }
            
            /* Section Summary Styling */
            .section-summary {
                background-color: #f8f9fa;
                border-top: 2px solid #e2e8f0;
                padding: 12px 15px;
                margin-top: 15px;
                text-align: center;
                border-radius: 0 0 5px 5px;
            }
            
            .section-summary .summary-item {
                margin-left: 0;
                margin-right: 15px;
                font-size: 11px;
                font-weight: 600;
                color: #34495e;
            }
            
            .section-summary .summary-separator {
                color: #bdc3c7;
                font-weight: 300;
                margin: 0 8px;
            }
            
            /* Category Table Styles */
            .category-table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 20px;
                font-size: 9px;
            }
            
            .table-header th {
                background-color: #34495e;
                color: white;
                padding: 6px 3px;
                text-align: center;
                font-weight: bold;
                border: 1px solid #2c3e50;
                font-size: 9px;
            }
            
            .section-header {
                position: relative;
            }
            
            .opening-header {
                background-color: #3498db !important;
            }
            
            .received-header {
                background-color: #27ae60 !important;
            }
            
            .withdrawn-header {
                background-color: #e74c3c !important;
            }
            
            .closing-header {
                background-color: #9b59b6 !important;
            }
            
            .size-header th {
                background-color: #5d6d7e;
                font-size: 8px;
                padding: 4px 2px;
            }
            
            .brand-col {
                background-color: #34495e !important;
                color: white;
                font-weight: bold;
                text-align: center;
                width: 120px;
            }
            
            .payout-col {
                background-color: #34495e !important;
                color: white;
                font-weight: bold;
                text-align: center;
                width: 80px;
            }
            
            .product-row td {
                padding: 5px 2px;
                border: 1px solid #bdc3c7;
                text-align: center;
                font-size: 9px;
            }
            
            .brand-name {
                text-align: left !important;
                font-weight: bold;
                color: #2c3e50;
                padding-left: 12px !important;
                padding-right: 8px !important;
                max-width: 120px;
                word-wrap: break-word;
                font-size: 10px;
                background-color: #f8f9fa;
                border-right: 2px solid #e2e8f0;
            }
            
            .stock-value {
                text-align: center;
                font-family: 'Courier New', monospace;
                font-size: 9px;
                min-width: 25px;
            }
            
            .payout-value {
                text-align: right;
                font-family: 'Courier New', monospace;
                font-weight: bold;
                color: #27ae60;
                padding-right: 8px !important;
            }
            

            
            .spacer {
                background-color: transparent !important;
                border: none !important;
            }
            
            .size-col {
                width: 25px;
                text-align: center;
                font-size: 8px;
            }
            
            .product-row {
                background-color: #ffffff;
                border-bottom: 2px solid #e2e8f0;
            }
            
            .product-row:hover {
                background-color: #f8f9fa;
            }
            
            .size-value {
                text-align: center;
                font-family: 'Courier New', monospace;
                font-size: 8px;
                min-width: 25px;
                border: 1px solid #e2e8f0;
            }
            

            
            table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 15px;
                font-size: 10px;
            }
            
            th {
                background-color: #2c3e50;
                color: white;
                padding: 8px 5px;
                text-align: left;
                font-weight: bold;
                border: 1px solid #34495e;
            }
            
            td {
                padding: 6px 5px;
                border: 1px solid #bdc3c7;
                vertical-align: top;
            }
            
            tr:nth-child(even) {
                background-color: #f8f9fa;
            }
            
            tr:hover {
                background-color: #e8f4fd;
            }
            
            .number {
                text-align: right;
                font-family: 'Courier New', monospace;
            }
            
            .currency {
                text-align: right;
                font-family: 'Courier New', monospace;
                color: #27ae60;
            }
            
            .profit {
                color: #e67e22;
                font-weight: bold;
            }
            
            .totals-row {
                background-color: #2c3e50 !important;
                color: white;
                font-weight: bold;
            }
            
            .totals-row td {
                border-color: #34495e;
            }
            
            .footer {
                text-align: center;
                font-size: 9px;
                color: #7f8c8d;
                border-top: 1px solid #bdc3c7;
                padding-top: 10px;
                margin-top: 20px;
            }
            
            .no-data {
                text-align: center;
                padding: 50px;
                color: #7f8c8d;
                font-style: italic;
                font-size: 14px;
            }
            
            .page-break {
                page-break-before: always;
            }
            
            .variant-row {
                background-color: #f8f9fa;
            }
            
            .variant-details {
                background-color: #f1f2f6;
                margin: 0;
                padding: 8px;
                border-radius: 3px;
            }
            
            .variant-table {
                font-size: 9px;
                margin: 0;
                width: 100%;
                border-collapse: collapse;
            }
            
            .variant-table th {
                background-color: #57606f;
                color: white;
                padding: 4px 6px;
                text-align: center;
                font-size: 8px;
                border: 1px solid #4a5568;
            }
            
            .variant-table td {
                padding: 4px 6px;
                border: 1px solid #e2e8f0;
                text-align: center;
                font-size: 8px;
            }
            
            .size-name {
                font-weight: bold;
                background-color: #e2e8f0;
                color: #2d3748;
            }
            
            .variant-qty {
                font-family: 'Courier New', monospace;
                text-align: center;
            }
            
            .variant-price, .variant-value {
                font-family: 'Courier New', monospace;
                text-align: right;
                color: #27ae60;
            }
        </style>
        """
