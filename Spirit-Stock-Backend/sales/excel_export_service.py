"""
Excel Export Service for Sales Data

This module provides comprehensive Excel export functionality for sales data with
professional formatting and enhanced styling.

Features:
- High-quality Excel generation using openpyxl
- Professional styling with enhanced formatting
- Daily sales exports with comprehensive data
- Clean and readable layout with proper spacing
- Fallback to CSV if Excel generation fails
"""

import csv
import io
import logging
from datetime import datetime, date
from typing import List, Dict, Any, Optional, Union
from django.http import HttpResponse
from django.utils import timezone
import time
from django.db.models import QuerySet
from django.core.exceptions import ValidationError
from .models import ItemSales
from Inventory.models import InventoryVariant

logger = logging.getLogger(__name__)


class SalesExcelExportService:
    """
    Dedicated service class for handling sales exports in Excel format.
    Supports daily sales exports with comprehensive data and professional styling.
    """
    
    # Export field configurations
    FIELD_CONFIGS = {
        'minimal': [
            'date', 'category', 'code', 'product', 'total_sales_value'
        ],
        'basic': [
            'date', 'category', 'code', 'product', 'opening_stock', 
            'received_stock', 'withdrawn_stock', 'closing_stock', 'total_sales_value'
        ],
        'detailed': [
            'date', 'category', 'code', 'product', 'opening_stock', 
            'received_stock', 'withdrawn_stock', 'closing_stock', 'total_sales_value',
            'created_by', 'created_at', 'last_updated_by', 'last_updated_date'
        ],
        'comprehensive': [
            'date', 'category', 'code', 'product', 'opening_stock', 
            'received_stock', 'withdrawn_stock', 'closing_stock', 'total_sales_value',
            'created_by', 'created_at', 'last_updated_by', 'last_updated_date'
        ]
    }
    
    # CSV headers for different field levels
    CSV_HEADERS = {
        'minimal': ['Date', 'Category', 'Code', 'Product', 'Total Sales Value'],
        'basic': [
            'Date', 'Category', 'Code', 'Product', 'Opening Stock', 
            'Received Stock', 'Withdrawn Stock', 'Closing Stock', 'Total Sales Value'
        ],
        'detailed': [
            'Date', 'Category', 'Code', 'Product', 'Opening Stock', 
            'Received Stock', 'Withdrawn Stock', 'Closing Stock', 'Total Sales Value',
            'Created By', 'Created At', 'Last Updated By', 'Last Updated Date'
        ],
        'comprehensive': [
            'Date', 'Category', 'Code', 'Product', 'Opening Stock', 
            'Received Stock', 'Withdrawn Stock', 'Closing Stock', 'Total Sales Value',
            'Created By', 'Created At', 'Last Updated By', 'Last Updated Date'
        ]
    }
    
    def __init__(self, queryset: QuerySet, user=None):
        """
        Initialize the export service with a queryset and optional user.
        
        Args:
            queryset: The ItemSales queryset to export
            user: Optional user object to get shop name and other user-specific data
        """
        self.queryset = queryset
        self.user = user
        self._validate_queryset()
    
    def _validate_queryset(self):
        """Validate that the queryset contains ItemSales objects."""
        if not self.queryset.exists():
            return
        
        first_item = self.queryset.first()
        if not isinstance(first_item, ItemSales):
            raise ValidationError("Queryset must contain ItemSales objects")
    
    def _get_shop_name(self) -> str:
        """Get the shop name from the user or return a default."""
        logger.info(f"_get_shop_name called with user: {self.user}")
        
        # Check if user is None or AnonymousUser
        if not self.user or (hasattr(self.user, 'is_anonymous') and self.user.is_anonymous):
            logger.info("User is None or AnonymousUser, returning default")
            return "Sales Report"
        
        # Check if user has shop_name field and it's not empty
        if hasattr(self.user, 'shop_name') and self.user.shop_name:
            logger.info(f"Returning shop_name: {self.user.shop_name}")
            return str(self.user.shop_name)
        
        # Check if user has username
        if hasattr(self.user, 'username') and self.user.username:
            logger.info(f"Returning username-based name: Shop: {self.user.username}")
            return f"Shop: {self.user.username}"
        
        # Fallback
        logger.info("Returning default: Sales Report")
        return "Sales Report"
    
    def _calculate_manual_payout(self, item):
        """
        Calculate payout manually using withdrawn_stock quantities and variant prices.
        This is a fallback method when sales_value property is not available.
        
        Args:
            item: The ItemSales item
            
        Returns:
            Float value representing the payout amount in rupees
        """
        try:
            from Inventory.models import InventoryVariant
            from decimal import Decimal
            
            total_payout = Decimal('0.00')
            
            if not item.withdrawn_stock:
                return 0.0
            
            # Calculate payout for each size variant
            for size, quantity in item.withdrawn_stock.items():
                try:
                    # Get the variant price for this size
                    variant = InventoryVariant.objects.get(
                        inventory__code=item.code, 
                        size=size
                    )
                    
                    # Calculate payout for this size: quantity * price
                    size_payout = Decimal(str(quantity)) * variant.price
                    total_payout += size_payout
                    
                    logger.debug(f"Size {size}: {quantity} × ₹{variant.price} = ₹{size_payout}")
                    
                except InventoryVariant.DoesNotExist:
                    logger.warning(f"Variant not found for {item.code} size {size}, skipping")
                    continue
                except (ValueError, TypeError) as e:
                    logger.warning(f"Error calculating payout for {item.code} size {size}: {str(e)}")
                    continue
            
            logger.debug(f"Total manual payout for {item.code}: ₹{total_payout}")
            return float(total_payout)
            
        except Exception as e:
            logger.error(f"Failed to calculate manual payout for {item.code}: {str(e)}")
            return 0.0
    
    def _get_payout_values_direct_db(self, target_date):
        """
        Get payout values directly from the database using Django ORM.
        This is the fastest approach - no API calls, direct database access.
        
        Args:
            target_date: The target date for the export
            
        Returns:
            Dictionary mapping item codes to their withdrawn_total values
        """
        try:
            from django.db import connection
            from django.db.models import Sum, Q
            
            logger.info(f"Fetching payout values directly from database for date: {target_date}")
            
            # Method 1: Try to use the existing queryset if available
            if hasattr(self, 'queryset') and self.queryset:
                logger.info("Using existing queryset for direct database access")
                
                # Filter by date and get all items
                daily_items = self.queryset.filter(date=target_date)
                
                payout_lookup = {}
                category_counts = {}
                
                for item in daily_items:
                    try:
                        # Use the sales_value property which correctly calculates monetary payout
                        if hasattr(item, 'sales_value'):
                            payout_value = float(item.sales_value)
                            logger.debug(f"Using sales_value property for {item.code}: ₹{payout_value}")
                        else:
                            # Fallback: calculate manually using withdrawn_stock quantities and prices
                            payout_value = self._calculate_manual_payout(item)
                            logger.debug(f"Calculated manual payout for {item.code}: ₹{payout_value}")
                        
                        payout_lookup[item.code] = payout_value
                        category_counts[item.category] = category_counts.get(item.category, 0) + 1
                        
                    except (ValueError, TypeError, AttributeError) as e:
                        logger.warning(f"Failed to calculate payout for {item.code}: {str(e)}, using 0.0")
                        payout_lookup[item.code] = 0.0
                        category_counts[item.category] = category_counts.get(item.category, 0) + 1
                
                logger.info(f"Direct DB query successful: {len(payout_lookup)} items across categories: {category_counts}")
                return payout_lookup
            
            else:
                logger.info("No existing queryset, using direct database query")
                
                # Method 2: Direct database query using ItemSales model
                from .models import ItemSales
                
                # Get all sales items for the target date
                daily_sales = ItemSales.objects.filter(date=target_date).select_related()
                
                payout_lookup = {}
                category_counts = {}
                
                for item in daily_sales:
                    try:
                        # Use the sales_value property which correctly calculates monetary payout
                        if hasattr(item, 'sales_value'):
                            payout_value = float(item.sales_value)
                            logger.debug(f"Using sales_value property for {item.code}: ₹{payout_value}")
                        else:
                            # Fallback: calculate manually using withdrawn_stock quantities and prices
                            payout_value = self._calculate_manual_payout(item)
                            logger.debug(f"Calculated manual payout for {item.code}: ₹{payout_value}")
                        
                        payout_lookup[item.code] = payout_value
                        category_counts[item.category] = category_counts.get(item.category, 0) + 1
                        
                    except (ValueError, TypeError, AttributeError) as e:
                        logger.warning(f"Failed to calculate payout for {item.code}: {str(e)}, using 0.0")
                        payout_lookup[item.code] = 0.0
                        category_counts[item.category] = category_counts.get(item.category, 0) + 1
                
                logger.info(f"Direct DB query successful: {len(payout_lookup)} items across categories: {category_counts}")
                return payout_lookup
                
        except Exception as e:
            logger.error(f"Failed to get payout values from database: {str(e)}")
            return {}
    
    def _get_payout_values_single_call(self, target_date):
        """
        Get payout values for all items across all categories in a single API call.
        This method is kept for backward compatibility and fallback scenarios.
        
        Args:
            target_date: The target date for the export
            
        Returns:
            Dictionary mapping item codes to their withdrawn_total values
        """
        try:
            import requests
            from django.conf import settings
            
            # Build the API URL for daily sales - no category filter
            base_url = getattr(settings, 'API_BASE_URL', 'http://localhost:8000')
            api_url = f"{base_url}/api/sales/daily-sales/"
            
            # Prepare query parameters - only date, no category filter
            params = {
                'date': target_date.strftime('%Y-%m-%d')
            }
            
            logger.info(f"Making single API call to get all payout values for date: {target_date}")
            
            # Make the single API request
            response = requests.get(api_url, params=params, timeout=15)  # Increased timeout for larger response
            
            if response.status_code == 200:
                try:
                    data = response.json()
                    logger.info(f"Single API response received: {len(data) if isinstance(data, list) else 'dict'} total items")
                    
                    # Handle different response formats
                    if isinstance(data, dict):
                        if 'results' in data:
                            items = data['results']
                        elif 'data' in data:
                            items = data['data']
                        else:
                            items = [data]
                    elif isinstance(data, list):
                        items = data
                    else:
                        logger.error(f"Unexpected API response format: {type(data)}")
                        return {}
                    
                    # Create a lookup dictionary for fast access across all categories
                    payout_lookup = {}
                    category_counts = {}
                    
                    for sale_item in items:
                        if isinstance(sale_item, dict):
                            code = sale_item.get('code')
                            category = sale_item.get('category', 'Unknown')
                            withdrawn_total = sale_item.get('withdrawn_total', 0.0)
                            
                            if code and code.strip():  # Ensure code is not empty or whitespace
                                # Ensure withdrawn_total is a valid number
                                try:
                                    if withdrawn_total is None:
                                        withdrawn_total = 0.0
                                    elif isinstance(withdrawn_total, str):
                                        withdrawn_total = float(withdrawn_total) if withdrawn_total.strip() else 0.0
                                    else:
                                        withdrawn_total = float(withdrawn_total)
                                    
                                    payout_lookup[code] = withdrawn_total
                                    category_counts[category] = category_counts.get(category, 0) + 1
                                except (ValueError, TypeError):
                                    logger.warning(f"Invalid withdrawn_total value for {code}: {withdrawn_total}, using 0.0")
                                    payout_lookup[code] = 0.0
                                    category_counts[category] = category_counts.get(category, 0) + 1
                    
                    logger.info(f"Created payout lookup with {len(payout_lookup)} items across categories: {category_counts}")
                    return payout_lookup
                    
                except Exception as json_error:
                    logger.error(f"Failed to parse JSON response: {str(json_error)}")
                    return {}
            else:
                logger.warning(f"API request failed with status {response.status_code}")
                return {}
                
        except Exception as e:
            logger.error(f"Failed to get payout values in single call: {str(e)}")
            return {}
    
    def _get_payout_values_batch(self, target_date, category):
        """
        Get payout values for all items in a category in a single API call.
        This method is kept for backward compatibility and fallback scenarios.
        
        Args:
            target_date: The target date for the export
            category: The category to fetch data for
            
        Returns:
            Dictionary mapping item codes to their withdrawn_total values
        """
        try:
            import requests
            from django.conf import settings
            
            # Build the API URL for daily sales
            base_url = getattr(settings, 'API_BASE_URL', 'http://localhost:8000')
            api_url = f"{base_url}/api/sales/daily-sales/"
            
            # Prepare query parameters
            params = {
                'date': target_date.strftime('%Y-%m-%d'),
                'category': category
            }
            
            # Make the API request
            response = requests.get(api_url, params=params, timeout=10)
            
            if response.status_code == 200:
                try:
                    data = response.json()
                    logger.info(f"Batch API response received for {category}: {len(data) if isinstance(data, list) else 'dict'} items")
                    
                    # Handle different response formats
                    if isinstance(data, dict):
                        if 'results' in data:
                            items = data['results']
                        elif 'data' in data:
                            items = data['data']
                        else:
                            items = [data]
                    elif isinstance(data, list):
                        items = data
                    else:
                        logger.error(f"Unexpected API response format for {category}: {type(data)}")
                        return {}
                    
                    # Create a lookup dictionary for fast access
                    payout_lookup = {}
                    for sale_item in items:
                        if isinstance(sale_item, dict):
                            code = sale_item.get('code')
                            withdrawn_total = sale_item.get('withdrawn_total', 0.0)
                            if code and code.strip():  # Ensure code is not empty or whitespace
                                # Ensure withdrawn_total is a valid number
                                try:
                                    if withdrawn_total is None:
                                        withdrawn_total = 0.0
                                    elif isinstance(withdrawn_total, str):
                                        withdrawn_total = float(withdrawn_total) if withdrawn_total.strip() else 0.0
                                    else:
                                        withdrawn_total = float(withdrawn_total)
                                    
                                    payout_lookup[code] = withdrawn_total
                                except (ValueError, TypeError):
                                    logger.warning(f"Invalid withdrawn_total value for {code}: {withdrawn_total}, using 0.0")
                                    payout_lookup[code] = 0.0
                    
                    logger.info(f"Created payout lookup for {category}: {len(payout_lookup)} items")
                    return payout_lookup
                    
                except Exception as json_error:
                    logger.error(f"Failed to parse JSON response for {category}: {str(json_error)}")
                    return {}
            else:
                logger.warning(f"API request failed for {category} with status {response.status_code}")
                return {}
                
        except Exception as e:
            logger.error(f"Failed to get batch payout values for {category}: {str(e)}")
            return {}
    
    def _get_payout_value(self, item, target_date, payout_cache=None):
        """
        Get the actual payout value from cached data or fallback to simple calculation.
        
        Args:
            item: The ItemSales item
            target_date: The target date for the export
            payout_cache: Optional cached payout values dictionary
            
        Returns:
            Float value representing the payout amount (never None)
        """
        # If we have cached payout values, use them
        if payout_cache and item.code in payout_cache:
            cached_value = payout_cache[item.code]
            # Ensure the cached value is valid
            if cached_value is not None and isinstance(cached_value, (int, float)):
                return float(cached_value)
            else:
                logger.warning(f"Invalid cached payout value for {item.code}: {cached_value}, using fallback")
        
        # Fallback to correct calculation using sales_value or manual calculation
        try:
            if hasattr(item, 'sales_value'):
                return float(item.sales_value)
            else:
                return self._calculate_manual_payout(item)
        except (ValueError, TypeError, AttributeError):
            logger.warning(f"Failed to calculate fallback payout for {item.code}, using 0.0")
            return 0.0
    
    def export_to_json(self, fields: str = 'basic', limit: int = 500) -> Dict[str, Any]:
        """
        Export sales data to JSON format.
        
        Args:
            fields: Field level ('minimal', 'basic', 'detailed')
            limit: Maximum number of items to export
            
        Returns:
            Dictionary containing export data
        """
        try:
            if fields not in self.FIELD_CONFIGS:
                fields = 'basic'
            
            # Apply limit
            results = self.queryset[:limit]
            
            if fields == 'minimal':
                export_data = []
                for item in results:
                    export_data.append({
                        'date': item.date,
                        'category': item.category,
                        'code': item.code,
                        'product': item.product,
                        'total_sales_value': float(item.sales_value)
                    })
            elif fields == 'basic':
                export_data = []
                for item in results:
                    export_data.append({
                        'date': item.date,
                        'category': item.category,
                        'code': item.code,
                        'product': item.product,
                        'opening_stock': item.opening_stock,
                        'received_stock': item.received_stock,
                        'withdrawn_stock': item.withdrawn_stock,
                        'closing_stock': item.closing_stock,
                        'total_sales_value': float(item.sales_value)
                    })
            else:  # detailed and comprehensive
                export_data = []
                for item in results:
                    export_data.append({
                        'date': item.date,
                        'category': item.category,
                        'code': item.code,
                        'product': item.product,
                        'opening_stock': item.opening_stock,
                        'received_stock': item.received_stock,
                        'withdrawn_stock': item.withdrawn_stock,
                        'closing_stock': item.closing_stock,
                        'total_sales_value': float(item.sales_value),
                        'created_by': item.created_by.username if item.created_by else None,
                        'created_at': item.created_at,
                        'last_updated_by': item.last_updated_by.username if item.last_updated_by else None,
                        'last_updated_date': item.last_updated_date
                    })
            
            return {
                'export_type': 'sales_json',
                'field_level': fields,
                'total_records': len(export_data),
                'export_date': timezone.now().isoformat(),
                'data': export_data
            }
            
        except Exception as e:
            logger.error(f"JSON export failed: {str(e)}")
            raise
    
    def export_to_csv(self, fields: str = 'basic', limit: int = 2000) -> HttpResponse:
        """
        Export sales data to CSV format.
        
        Args:
            fields: Field level ('minimal', 'basic', 'detailed')
            limit: Maximum number of items to export
            
        Returns:
            HTTP response with CSV file
        """
        try:
            if fields not in self.FIELD_CONFIGS:
                fields = 'basic'
            
            # Apply limit
            results = self.queryset[:limit]
            
            # Create CSV response
            response = HttpResponse(
                content_type='text/csv; charset=utf-8',
                headers={'Content-Disposition': f'attachment; filename="sales_export_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'}
            )
            
            # Use UTF-8 BOM for Excel compatibility
            response.write('\ufeff')
            
            # Create CSV writer
            csv_writer = csv.writer(response)
            
            # Write headers
            headers = self.CSV_HEADERS[fields]
            csv_writer.writerow(headers)
            
            # Write data rows
            for item in results:
                if fields == 'minimal':
                    row = [
                        item.date, item.category, item.code, item.product,
                        str(item.sales_value)
                    ]
                elif fields == 'basic':
                    row = [
                        item.date, item.category, item.code, item.product,
                        self._format_stock_json(item.opening_stock),
                        self._format_stock_json(item.received_stock),
                        self._format_stock_json(item.withdrawn_stock),
                        self._format_stock_json(item.closing_stock),
                        str(item.sales_value)
                    ]
                else:  # detailed and comprehensive
                    row = [
                        item.date, item.category, item.code, item.product,
                        self._format_stock_json(item.opening_stock),
                        self._format_stock_json(item.received_stock),
                        self._format_stock_json(item.withdrawn_stock),
                        self._format_stock_json(item.closing_stock),
                        str(item.sales_value),
                        self._safe_str(item.created_by.username if item.created_by else None),
                        self._safe_str(item.created_at),
                        self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                        self._safe_str(item.last_updated_date)
                    ]
                
                csv_writer.writerow(row)
            
            return response
            
        except Exception as e:
            logger.error(f"CSV export failed: {str(e)}")
            raise
    
    def export_to_excel(self, fields: str = 'detailed', limit: int = 2000, target_date: date = None) -> HttpResponse:
        """
        Export sales data to Excel format replicating the dashboard structure exactly.
        
        Args:
            fields: Field level ('minimal', 'basic', 'detailed', 'comprehensive')
            limit: Maximum number of records to export
            target_date: Optional target date for payout calculations
            
        Returns:
            HTTP response with Excel file
        """
        try:
            # Check if openpyxl is available
            try:
                from openpyxl import Workbook
                from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
                from openpyxl.utils import get_column_letter
                from openpyxl.formatting.rule import ColorScaleRule, CellIsRule
                logger.info("openpyxl imports successful")
            except ImportError as import_error:
                logger.warning(f"openpyxl not available: {import_error}, falling back to CSV export")
                return self.export_to_csv(fields, limit)
            
            if fields not in self.FIELD_CONFIGS:
                fields = 'detailed'
            
            # Apply limit and optimize queryset for performance
            results = self.queryset[:limit]
            
            # Performance optimization: Pre-fetch related data to avoid N+1 queries
            logger.info(f"Optimizing queryset for {len(results)} items...")
            start_time = time.time()
            
            # Create workbook and worksheet
            wb = Workbook()
            ws = wb.active
            ws.title = "Sales Dashboard Export"
            logger.info("Workbook created successfully")
            
            # Define the exact structure from the dashboard
            # Category-specific stock sizes
            category_sizes = {
                'Liquor': ['2L', 'L', 'F', 'H', 'N', '90', '60'],
                'Beer': ['650', '550', '330'],
                'Country Liquor': ['F', 'N', '90']
            }
            logger.info(f"Category sizes defined: {category_sizes}")
            
            # Define styling
            header_font = Font(bold=True, color="FFFFFF", size=12)
            header_fill = PatternFill(start_color="2F75B5", end_color="2F75B5", fill_type="solid")
            thin_border = Border(
                left=Side(style='thin'),
                right=Side(style='thin'),
                top=Side(style='thin'),
                bottom=Side(style='thin')
            )
            header_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            
            # Add shop name at the top with proper spacing
            shop_name = self._get_shop_name()
            logger.info(f"Adding shop name: {shop_name}")
            
            # Calculate the maximum columns needed for merging
            max_columns = 0
            for category in ['Liquor', 'Beer', 'Country Liquor']:
                if category in category_sizes:
                    sizes = category_sizes[category]
                    category_columns = 1 + len(sizes) * 4 + 1  # Brand Name + 4 stock types + Payout
                    max_columns = max(max_columns, category_columns)
            
            # Merge cells for shop name header
            merge_end_col = max(max_columns, 10)  # At least 10 columns
            ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=merge_end_col)
            
            # Set shop name in merged cell
            shop_cell = ws.cell(row=1, column=1, value=shop_name)
            shop_cell.font = Font(bold=True, color="FFFFFF", size=16)
            shop_cell.fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
            shop_cell.border = thin_border
            shop_cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            ws.row_dimensions[1].height = 30
            
            # Add shop name below the title
            shop_name_below = "Spirit Stock - Sales Report"
            ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=merge_end_col)
            shop_name_below_cell = ws.cell(row=2, column=1, value=shop_name_below)
            shop_name_below_cell.font = Font(bold=True, color="FFFFFF", size=14)
            shop_name_below_cell.fill = PatternFill(start_color="2F75B5", end_color="2F75B5", fill_type="solid")
            shop_name_below_cell.border = thin_border
            shop_name_below_cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            ws.row_dimensions[2].height = 25
            
            # Add a visible spacer row for spacing
            spacer_fill = PatternFill(start_color="F0F0F0", end_color="F0F0F0", fill_type="solid")
            for col in range(1, merge_end_col + 1):
                spacer_cell = ws.cell(row=3, column=col, value="")
                spacer_cell.fill = spacer_fill
                spacer_cell.border = thin_border
            ws.row_dimensions[3].height = 15  # Make spacer row visible
            current_row = 4
            
            # Process data by categories
            logger.info(f"Starting to process categories, total results: {len(results)}")
            
            # Pre-fetch all payout values using the most efficient method available
            payout_cache = {}
            if target_date:
                logger.info("Pre-fetching all payout values using optimal method...")
                
                # Priority 1: Direct database query (fastest, no API calls)
                try:
                    logger.info("Attempting direct database query for payout values...")
                    payout_cache = self._get_payout_values_direct_db(target_date)
                    if payout_cache:
                        logger.info(f"✅ Direct DB query successful: {len(payout_cache)} payout values retrieved")
                    else:
                        logger.warning("Direct DB query returned no data, trying API fallback...")
                        raise Exception("No data from direct DB query")
                        
                except Exception as db_error:
                    logger.warning(f"Direct DB query failed: {str(db_error)}, falling back to API approach...")
                    
                    # Priority 2: Single API call (efficient, reliable)
                    try:
                        logger.info("Attempting single API call for payout values...")
                        payout_cache = self._get_payout_values_single_call(target_date)
                        if payout_cache:
                            logger.info(f"✅ Single API call successful: {len(payout_cache)} payout values retrieved")
                        else:
                            logger.warning("Single API call failed, trying batch approach...")
                            raise Exception("No data from single API call")
                            
                    except Exception as api_error:
                        logger.warning(f"Single API call failed: {str(api_error)}, falling back to batch approach...")
                        
                        # Priority 3: Batch API calls (reliable fallback)
                        for category in ['Liquor', 'Beer', 'Country Liquor']:
                            category_items = [item for item in results if item.category == category]
                            if category_items:
                                logger.info(f"Fetching payout values for {category} category ({len(category_items)} items)")
                                category_payouts = self._get_payout_values_batch(target_date, category)
                                payout_cache.update(category_payouts)
                                logger.info(f"Added {len(category_payouts)} payout values to cache for {category}")
                
                logger.info(f"Total payout values cached: {len(payout_cache)}")
                
                # Log some sample payout values for verification
                if payout_cache:
                    sample_items = list(payout_cache.items())[:5]  # First 5 items
                    logger.info("Sample payout values for verification:")
                    for code, payout in sample_items:
                        logger.info(f"  {code}: ₹{payout:.2f}")
            
            for category in ['Liquor', 'Beer', 'Country Liquor']:
                # Get items for this category
                category_items = [item for item in results if item.category == category]
                logger.info(f"Category {category}: {len(category_items)} items")
                
                if not category_items:
                    continue
                
                # Calculate columns needed for this category
                sizes = category_sizes[category]
                category_columns = 1 + len(sizes) * 4 + 1  # Brand Name + 4 stock types + Payout
                
                # Write category header
                category_header_font = Font(bold=True, color="2F75B5", size=14)
                category_colors = {
                    'Liquor': 'E6F3FF',      # Light blue
                    'Beer': 'FFF2CC',        # Light yellow
                    'Country Liquor': 'E6FFE6'  # Light green
                }
                category_header_fill = PatternFill(start_color=category_colors[category], end_color=category_colors[category], fill_type="solid")
                
                # Merge cells for category header
                ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=category_columns)
                category_cell = ws.cell(row=current_row, column=1, value=f"🍾 {category} Section")
                category_cell.font = category_header_font
                category_cell.fill = category_header_fill
                category_cell.border = thin_border
                category_cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
                
                ws.row_dimensions[current_row].height = 25
                current_row += 1
                
                # Write headers for this category
                # Brand Name column with enhanced styling
                brand_name_font = Font(bold=True, color="FFFFFF", size=12)
                brand_name_fill = PatternFill(start_color="2F75B5", end_color="2F75B5", fill_type="solid")  # Standard blue
                ws.cell(row=current_row, column=1, value="Brand Name")
                ws.cell(row=current_row, column=1).font = brand_name_font
                ws.cell(row=current_row, column=1).fill = brand_name_fill
                ws.cell(row=current_row, column=1).border = thin_border
                ws.cell(row=current_row, column=1).alignment = header_alignment
                
                # Stock type headers with enhanced styling
                current_col = 2
                stock_header_colors = {
                    "Opening Stock": "4472C4",      # Dark blue
                    "Received": "70AD47",           # Dark green
                    "Withdrawn": "C5504B",         # Dark red
                    "Closing Stock": "FFC000"       # Dark orange
                }
                
                for stock_type in ["Opening Stock", "Received", "Withdrawn", "Closing Stock"]:
                    # Merge cells for the main header
                    start_col = current_col
                    end_col = current_col + len(sizes) - 1
                    ws.merge_cells(start_row=current_row, start_column=start_col, end_row=current_row, end_column=end_col)
                    
                    # Write the main header with enhanced styling
                    cell = ws.cell(row=current_row, column=start_col, value=stock_type)
                    cell.font = Font(bold=True, color="FFFFFF", size=12)
                    cell.fill = PatternFill(start_color=stock_header_colors[stock_type], end_color=stock_header_colors[stock_type], fill_type="solid")
                    cell.border = thin_border
                    cell.alignment = header_alignment
                    
                    current_col += len(sizes)
                
                # Payout column with enhanced styling
                payout_font = Font(bold=True, color="FFFFFF", size=12)
                payout_fill = PatternFill(start_color="8E44AD", end_color="8E44AD", fill_type="solid")  # Purple
                ws.cell(row=current_row, column=current_col, value="Payout (₹)")
                ws.cell(row=current_row, column=current_col).font = payout_font
                ws.cell(row=current_row, column=current_col).fill = payout_fill
                ws.cell(row=current_row, column=current_col).border = thin_border
                ws.cell(row=current_row, column=current_col).alignment = header_alignment
                
                current_row += 1
                
                # Write subheadings for this category
                # Brand Name subheading with enhanced styling
                brand_name_subheading_fill = PatternFill(start_color="E6F3FF", end_color="E6F3FF", fill_type="solid")  # Light blue
                ws.cell(row=current_row, column=1, value="")
                ws.cell(row=current_row, column=1).fill = brand_name_subheading_fill
                ws.cell(row=current_row, column=1).border = thin_border
                
                # Stock subheadings with enhanced styling
                current_col = 2
                stock_subheading_colors = {
                    "Opening Stock": "D9E1F2",      # Light blue
                    "Received": "E2EFDA",           # Light green
                    "Withdrawn": "F2D9D9",         # Light red
                    "Closing Stock": "FFF2CC"       # Light orange
                }
                
                for stock_type in ["Opening Stock", "Received", "Withdrawn", "Closing Stock"]:
                    for size in sizes:
                        sub_cell = ws.cell(row=current_row, column=current_col, value=size)
                        sub_cell.font = Font(bold=True, color="2F75B5", size=10)
                        sub_cell.fill = PatternFill(start_color=stock_subheading_colors[stock_type], end_color=stock_subheading_colors[stock_type], fill_type="solid")
                        sub_cell.border = thin_border
                        sub_cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
                        current_col += 1
                
                # Payout subheading with enhanced styling
                payout_subheading_fill = PatternFill(start_color="F4E6F7", end_color="F4E6F7", fill_type="solid")  # Light purple
                ws.cell(row=current_row, column=current_col, value="")
                ws.cell(row=current_row, column=current_col).fill = payout_subheading_fill
                ws.cell(row=current_row, column=current_col).border = thin_border
                
                current_row += 1
                
                # Write data rows for this category
                for item in category_items:
                    # Brand Name
                    ws.cell(row=current_row, column=1, value=item.product)
                    ws.cell(row=current_row, column=1).border = thin_border
                    ws.cell(row=current_row, column=1).alignment = Alignment(horizontal='left', vertical='center')
                    
                    # Stock data columns
                    current_col = 2
                    
                    # Opening Stock
                    for size in sizes:
                        try:
                            value = item.opening_stock.get(size, 0) if item.opening_stock else 0
                        except (AttributeError, TypeError):
                            value = 0
                        ws.cell(row=current_row, column=current_col, value=value)
                        ws.cell(row=current_row, column=current_col).border = thin_border
                        ws.cell(row=current_row, column=current_col).alignment = Alignment(horizontal='right', vertical='center')
                        current_col += 1
                    
                    # Received Stock
                    for size in sizes:
                        try:
                            value = item.received_stock.get(size, 0) if item.received_stock else 0
                        except (AttributeError, TypeError):
                            value = 0
                        ws.cell(row=current_row, column=current_col, value=value)
                        ws.cell(row=current_row, column=current_col).border = thin_border
                        ws.cell(row=current_row, column=current_col).alignment = Alignment(horizontal='right', vertical='center')
                        current_col += 1
                    
                    # Withdrawn Stock
                    for size in sizes:
                        try:
                            value = item.withdrawn_stock.get(size, 0) if item.withdrawn_stock else 0
                        except (AttributeError, TypeError):
                            value = 0
                        ws.cell(row=current_row, column=current_col, value=value)
                        ws.cell(row=current_row, column=current_col).border = thin_border
                        ws.cell(row=current_row, column=current_col).alignment = Alignment(horizontal='right', vertical='center')
                        current_col += 1
                    
                    # Closing Stock
                    for size in sizes:
                        try:
                            value = item.closing_stock.get(size, 0) if item.closing_stock else 0
                        except (AttributeError, TypeError):
                            value = 0
                        ws.cell(row=current_row, column=current_col, value=value)
                        ws.cell(row=current_row, column=current_col).border = thin_border
                        ws.cell(row=current_row, column=current_col).alignment = Alignment(horizontal='right', vertical='center')
                        current_col += 1
                    
                    # Payout - Get the actual withdrawn amount from cached data
                    try:
                        payout_value = self._get_payout_value(item, target_date, payout_cache)
                        logger.debug(f"Retrieved payout value for {item.code}: {payout_value} (type: {type(payout_value)})")
                        
                        # Ensure payout_value is a valid number
                        if payout_value is None:
                            logger.warning(f"Payout value is None for {item.code}, using fallback")
                            payout_value = 0.0
                        elif not isinstance(payout_value, (int, float)):
                            logger.info(f"Converting payout value {payout_value} to float for {item.code}")
                            payout_value = float(payout_value) if payout_value else 0.0
                    except (ValueError, TypeError, AttributeError) as e:
                        logger.warning(f"Failed to get payout value for item {item.code}: {str(e)}, using fallback")
                        payout_value = 0.0
                    
                    # Safe formatting with fallback
                    try:
                        formatted_payout = f"₹{payout_value:.2f}"
                        logger.debug(f"Successfully formatted payout for {item.code}: {formatted_payout}")
                    except (TypeError, ValueError) as e:
                        logger.warning(f"Failed to format payout value {payout_value} for item {item.code}: {str(e)}, using fallback")
                        formatted_payout = "₹0.00"
                    
                    ws.cell(row=current_row, column=current_col, value=formatted_payout)
                    ws.cell(row=current_row, column=current_col).border = thin_border
                    ws.cell(row=current_row, column=current_col).alignment = Alignment(horizontal='right', vertical='center')
                    
                    current_row += 1
                
                # Add separator row between categories
                separator_fill = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")
                for col in range(1, category_columns + 1):
                    cell = ws.cell(row=current_row, column=col, value="")
                    cell.border = thin_border
                    cell.fill = separator_fill
                current_row += 1
            
            # Freeze panes - freeze after the shop name, title, spacing, and first category's headers and subheadings
            ws.freeze_panes = 'A6'
            
            # Apply column widths - we'll handle this differently for each category
            self._apply_section_based_column_widths(ws)
            
            # Add Daily Sales Summary worksheet
            self._add_daily_summary_worksheet(wb, target_date, results, payout_cache)
            
            # Save to bytes
            excel_file = io.BytesIO()
            wb.save(excel_file)
            excel_file.seek(0)
            
            # Create response
            response = HttpResponse(
                excel_file.getvalue(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            
            filename = f"sales_dashboard_{timezone.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            
            # Performance monitoring
            end_time = time.time()
            total_time = (end_time - start_time) * 1000  # Convert to milliseconds
            logger.info(f"Excel export completed in {total_time:.2f}ms for {len(results)} items")
            
            return response
            
        except Exception as e:
            logger.error(f"Excel export failed: {str(e)}")
            # Fallback to CSV export
            try:
                return self.export_to_csv(fields, limit)
            except Exception as csv_error:
                logger.error(f"CSV fallback also failed: {csv_error}")
                raise
    
    def export_daily_sales_excel(self, target_date: date, fields: str = 'detailed') -> HttpResponse:
        """
        Export daily sales data to Excel format for a specific date with category sections.
        
        Args:
            target_date: Date for which to export sales data
            fields: Field level ('minimal', 'basic', 'detailed', 'comprehensive')
            
        Returns:
            HTTP response with Excel file
        """
        try:
            # Filter queryset for the specific date
            daily_sales = self.queryset.filter(date=target_date)
            
            if not daily_sales.exists():
                # Return empty Excel file with message
                return self._create_empty_excel_response(target_date)
            
            # Create a new service instance with filtered data and user context
            daily_export_service = SalesExcelExportService(daily_sales, user=self.user)
            
            # Export to Excel using the filtered data with target date for payout calculations
            response = daily_export_service.export_to_excel(fields, 2000, target_date)
            
            # Note: The summary worksheet is automatically added by the export_to_excel method
            
            # Generate filename with date
            filename = f"daily_sales_{target_date.strftime('%Y%m%d')}_{timezone.now().strftime('%H%M%S')}.xlsx"
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            
            logger.info(f"Daily sales Excel export successful for date: {target_date}")
            return response
            
        except Exception as e:
            logger.error(f"Daily sales Excel export failed for date {target_date}: {str(e)}")
            raise
    
    def _create_empty_excel_response(self, target_date: date) -> HttpResponse:
        """
        Create an Excel response for when no sales data exists for a date.
        
        Args:
            target_date: Date for which no data exists
            
        Returns:
            HTTP response with empty Excel file
        """
        try:
            from openpyxl import Workbook
            
            # Create workbook and worksheet
            wb = Workbook()
            ws = wb.active
            ws.title = "Daily Sales Report"
            
            # Add shop name at the top
            shop_name = self._get_shop_name()
            ws['A1'] = shop_name
            ws['A1'].font = Font(bold=True, color="FFFFFF", size=16)
            ws['A1'].fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
            ws['A1'].alignment = Alignment(horizontal='center')
            ws.row_dimensions[1].height = 30
            
            # Add "Sales Report" title below
            ws['A2'] = "Sales Report"
            ws['A2'].font = Font(bold=True, color="FFFFFF", size=14)
            ws['A2'].fill = PatternFill(start_color="2F75B5", end_color="2F75B5", fill_type="solid")
            ws['A2'].alignment = Alignment(horizontal='center')
            ws.row_dimensions[2].height = 25
            
            # Add a visible spacer row for spacing
            spacer_fill = PatternFill(start_color="F0F0F0", end_color="F0F0F0", fill_type="solid")
            ws['A3'] = ""
            ws['A3'].fill = spacer_fill
            ws.row_dimensions[3].height = 15  # Make spacer row visible
            
            # Add message about no data
            ws['A5'] = f"No sales data found for {target_date.strftime('%B %d, %Y')}"
            ws['A6'] = "This report was generated but no sales records exist for the specified date."
            
            # Style the message
            from openpyxl.styles import Font, Alignment, PatternFill
            ws['A5'].font = Font(bold=True, size=14)
            ws['A6'].font = Font(size=12)
            ws['A5'].alignment = Alignment(horizontal='center')
            ws['A6'].alignment = Alignment(horizontal='center')
            
            # Save to bytes
            excel_file = io.BytesIO()
            wb.save(excel_file)
            excel_file.seek(0)
            
            # Create response
            response = HttpResponse(
                excel_file.getvalue(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            
            filename = f"daily_sales_{target_date.strftime('%Y%m%d')}_no_data.xlsx"
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            
            return response
            
        except Exception as e:
            logger.error(f"Failed to create empty Excel response: {str(e)}")
            # Fallback to simple text response
            response = HttpResponse(
                f"No sales data found for {target_date.strftime('%B %d, %Y')}",
                content_type='text/plain'
            )
            response['Content-Disposition'] = f'attachment; filename="no_data_{target_date.strftime('%Y%m%d')}.txt"'
            return response
    
    def _format_stock_json(self, stock_data: dict) -> str:
        """
        Format stock JSON data for display in Excel/CSV.
        
        Args:
            stock_data: Stock data dictionary
            
        Returns:
            Formatted string representation
        """
        if not stock_data:
            return "No Stock Data"
        
        try:
            # Format as "Size: Qty, Size: Qty"
            formatted_parts = []
            for size, qty in stock_data.items():
                formatted_parts.append(f"{size}: {qty}")
            return "; ".join(formatted_parts)
        except Exception:
            return str(stock_data)
    
    def _safe_str(self, value: Any) -> str:
        """
        Safely convert value to string, handling None and datetime objects.
        
        Args:
            value: Value to convert
            
        Returns:
            String representation of the value
        """
        if value is None:
            return ''
        elif isinstance(value, datetime):
            return value.strftime('%Y-%m-%d %H:%M:%S')
        else:
            return str(value)
    
    def _apply_section_based_column_widths(self, ws):
        """
        Apply optimized column widths for the section-based layout.
        
        Args:
            ws: The worksheet to optimize
        """
        try:
            from openpyxl.utils import get_column_letter
            
            # Brand Name column
            ws.column_dimensions['A'].width = 25
            
            # Stock columns - make them narrower since there are many
            # We'll set a reasonable width for all columns
            max_col = ws.max_column
            for col in range(2, max_col + 1):
                col_letter = get_column_letter(col)
                ws.column_dimensions[col_letter].width = 12
                
        except Exception as e:
            logger.error(f"Section-based column width optimization failed: {e}")
    
    def _apply_dashboard_column_widths(self, ws, total_columns):
        """
        Apply optimized column widths for the dashboard layout.
        
        Args:
            ws: The worksheet to optimize
            total_columns: Total number of columns
        """
        try:
            from openpyxl.utils import get_column_letter
            
            # Brand Name column
            ws.column_dimensions['A'].width = 25
            
            # Stock columns - make them narrower since there are many
            for col in range(2, total_columns):
                col_letter = get_column_letter(col)
                ws.column_dimensions[col_letter].width = 12
            
            # Payout column
            payout_col = get_column_letter(total_columns)
            ws.column_dimensions[payout_col].width = 15
                
        except Exception as e:
            logger.error(f"Dashboard column width optimization failed: {e}")
    
    def _fetch_daily_sales_summary(self, target_date):
        """
        Fetch daily sales summary data from the API.
        
        Args:
            target_date: The target date for the summary
            
        Returns:
            Dictionary containing the summary data or None if failed
        """
        try:
            import requests
            from django.conf import settings
            
            # Build the API URL for daily sales summary
            base_url = getattr(settings, 'API_BASE_URL', 'http://localhost:8000')
            api_url = f"{base_url}/api/sales/daily-sales-summary/"
            
            # Prepare query parameters
            params = {
                'date': target_date.strftime('%Y-%m-%d')
            }
            
            logger.info(f"Fetching daily sales summary from: {api_url} with params: {params}")
            
            # Make the API call
            response = requests.get(api_url, params=params, timeout=30)
            
            if response.status_code == 200:
                try:
                    summary_data = response.json()
                    logger.info(f"Successfully fetched daily sales summary: {len(summary_data) if isinstance(summary_data, list) else 'dict'} items")
                    logger.debug(f"Summary data sample: {summary_data[:2] if isinstance(summary_data, list) else list(summary_data.items())[:2]}")
                    return summary_data
                except ValueError as e:
                    logger.error(f"Failed to parse JSON response from daily sales summary API: {str(e)}")
                    logger.debug(f"Raw response: {response.text[:500]}")
                    return None
            else:
                logger.error(f"Daily sales summary API returned status {response.status_code}: {response.text}")
                return None
                
        except requests.exceptions.RequestException as e:
            logger.error(f"Request failed for daily sales summary API: {str(e)}")
            return None
        except Exception as e:
            logger.error(f"Unexpected error fetching daily sales summary: {str(e)}")
            return None
    
    def _add_daily_summary_worksheet(self, wb, target_date, results, payout_cache):
        """
        Add a Daily Sales Summary worksheet to the Excel workbook.
        
        Args:
            wb: The workbook to add the worksheet to
            target_date: The target date for the summary
            results: The sales data results
            payout_cache: Cached payout values
        """
        try:
            from openpyxl.styles import Font, PatternFill, Border, Alignment
            from openpyxl.utils import get_column_letter
            
            # Create new worksheet
            ws = wb.create_sheet("Daily Summary")
            
            # Define styles
            title_font = Font(bold=True, color="FFFFFF", size=16)
            title_fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
            header_font = Font(bold=True, color="FFFFFF", size=12)
            header_fill = PatternFill(start_color="2F75B5", end_color="2F75B5", fill_type="solid")
            subheader_font = Font(bold=True, color="2F75B5", size=11)
            subheader_fill = PatternFill(start_color="E6F3FF", end_color="E6F3FF", fill_type="solid")
            from openpyxl.styles import Side
            thin_border = Border(
                left=Side(style='thin'),
                right=Side(style='thin'),
                top=Side(style='thin'),
                bottom=Side(style='thin')
            )
            center_alignment = Alignment(horizontal='center', vertical='center')
            left_alignment = Alignment(horizontal='left', vertical='center')
            right_alignment = Alignment(horizontal='right', vertical='center')
            
            current_row = 1
            
            # Shop Name Header
            shop_name = self._get_shop_name()
            ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=6)
            ws.cell(row=current_row, column=1, value=shop_name)
            ws.cell(row=current_row, column=1).font = title_font
            ws.cell(row=current_row, column=1).fill = title_fill
            ws.cell(row=current_row, column=1).border = thin_border
            ws.cell(row=current_row, column=1).alignment = center_alignment
            ws.row_dimensions[current_row].height = 30
            current_row += 1
            
            # Report Title
            ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=6)
            ws.cell(row=current_row, column=1, value=f"Daily Sales Summary - {target_date.strftime('%B %d, %Y')}")
            ws.cell(row=current_row, column=1).font = Font(bold=True, color="FFFFFF", size=14)
            ws.cell(row=current_row, column=1).fill = PatternFill(start_color="2F75B5", end_color="2F75B5", fill_type="solid")
            ws.cell(row=current_row, column=1).border = thin_border
            ws.cell(row=current_row, column=1).alignment = center_alignment
            ws.row_dimensions[current_row].height = 25
            current_row += 1
            
            # Spacer row
            ws.row_dimensions[current_row].height = 15
            current_row += 1
            
            # Summary Statistics Section
            ws.cell(row=current_row, column=1, value="Summary Statistics")
            ws.cell(row=current_row, column=1).font = Font(bold=True, size=14, color="2F75B5")
            current_row += 1
            
            # Fetch daily sales summary data from API
            summary_data = self._fetch_daily_sales_summary(target_date)
            
            logger.info(f"Summary data fetched: {summary_data is not None}")
            if summary_data:
                logger.info(f"Summary data type: {type(summary_data)}")
                logger.info(f"Summary data content: {summary_data}")
                logger.info("Using API summary data for the summary worksheet")
                # Use the API summary data
                category_stats = self._process_api_summary_data(summary_data)
                logger.info(f"Processed category stats: {category_stats}")
            else:
                logger.warning("API summary data not available, falling back to calculated summary from results")
                # Fallback to calculated summary from results
                category_stats = self._calculate_summary_from_results(results, payout_cache)
                logger.info(f"Calculated category stats: {category_stats}")
            
            # Calculate totals from category stats
            total_items = sum(stats['count'] for stats in category_stats.values())
            total_payout = sum(stats['payout'] for stats in category_stats.values())
            
            # Summary table headers
            summary_headers = ["Category", "Items", "Total Payout (₹)", "Opening Stock", "Received", "Withdrawn", "Closing Stock"]
            for col, header in enumerate(summary_headers, 1):
                cell = ws.cell(row=current_row, column=col, value=header)
                cell.font = header_font
                cell.fill = header_fill
                cell.border = thin_border
                cell.alignment = center_alignment
            current_row += 1
            
            # Summary table data
            for category in ['Liquor', 'Beer', 'Country Liquor']:
                if category in category_stats:
                    stats = category_stats[category]
                    col = 1
                    
                    # Category name
                    ws.cell(row=current_row, column=col, value=category)
                    ws.cell(row=current_row, column=col).font = subheader_font
                    ws.cell(row=current_row, column=col).fill = subheader_fill
                    ws.cell(row=current_row, column=col).border = thin_border
                    ws.cell(row=current_row, column=col).alignment = left_alignment
                    col += 1
                    
                    # Items count
                    ws.cell(row=current_row, column=col, value=stats['count'])
                    ws.cell(row=current_row, column=col).border = thin_border
                    ws.cell(row=current_row, column=col).alignment = center_alignment
                    col += 1
                    
                    # Total payout
                    ws.cell(row=current_row, column=col, value=f"₹{stats['payout']:.2f}")
                    ws.cell(row=current_row, column=col).border = thin_border
                    ws.cell(row=current_row, column=col).alignment = right_alignment
                    col += 1
                    
                    # Stock quantities
                    for stock_type in ['opening_stock', 'received_stock', 'withdrawn_stock', 'closing_stock']:
                        ws.cell(row=current_row, column=col, value=stats[stock_type])
                        ws.cell(row=current_row, column=col).border = thin_border
                        ws.cell(row=current_row, column=col).alignment = right_alignment
                        col += 1
                    
                    current_row += 1
            
            # Total row
            total_row = current_row
            ws.cell(row=total_row, column=1, value="TOTAL")
            ws.cell(row=total_row, column=1).font = Font(bold=True, size=12)
            ws.cell(row=total_row, column=1).fill = PatternFill(start_color="FFC000", end_color="FFC000", fill_type="solid")
            ws.cell(row=total_row, column=1).border = thin_border
            ws.cell(row=total_row, column=1).alignment = left_alignment
            
            # Total values
            col = 2
            ws.cell(row=total_row, column=col, value=total_items)
            ws.cell(row=total_row, column=col).font = Font(bold=True)
            ws.cell(row=total_row, column=col).border = thin_border
            ws.cell(row=total_row, column=col).alignment = center_alignment
            col += 1
            
            ws.cell(row=total_row, column=col, value=f"₹{total_payout:.2f}")
            ws.cell(row=total_row, column=col).font = Font(bold=True)
            ws.cell(row=total_row, column=col).border = thin_border
            ws.cell(row=total_row, column=col).alignment = right_alignment
            col += 1
            
            # Total stock quantities
            for stock_type in ['opening_stock', 'received_stock', 'withdrawn_stock', 'closing_stock']:
                total_stock = sum(category_stats[cat][stock_type] for cat in category_stats)
                ws.cell(row=total_row, column=col, value=total_stock)
                ws.cell(row=total_row, column=col).font = Font(bold=True)
                ws.cell(row=total_row, column=col).border = thin_border
                ws.cell(row=total_row, column=col).alignment = right_alignment
                col += 1
            
            current_row += 2
            
            # Top Performers Section
            ws.cell(row=current_row, column=1, value="Top Performers by Payout")
            ws.cell(row=current_row, column=1).font = Font(bold=True, size=14, color="2F75B5")
            current_row += 1
            
            # Top performers table headers
            top_headers = ["Rank", "Product Code", "Product Name", "Category", "Payout (₹)"]
            for col, header in enumerate(top_headers, 1):
                cell = ws.cell(row=current_row, column=col, value=header)
                cell.font = header_font
                cell.fill = header_fill
                cell.border = thin_border
                cell.alignment = center_alignment
            current_row += 1
            
            # Top performers data (top 10 by payout)
            top_performers = sorted(
                [(item.code, item.product, item.category, payout_cache.get(item.code, 0.0)) 
                 for item in results if payout_cache.get(item.code, 0.0) > 0],
                key=lambda x: x[3],  # Sort by payout
                reverse=True
            )[:10]
            
            for rank, (code, product, category, payout) in enumerate(top_performers, 1):
                col = 1
                
                # Rank
                ws.cell(row=current_row, column=col, value=rank)
                ws.cell(row=current_row, column=col).border = thin_border
                ws.cell(row=current_row, column=col).alignment = center_alignment
                col += 1
                
                # Product Code
                ws.cell(row=current_row, column=col, value=code)
                ws.cell(row=current_row, column=col).border = thin_border
                ws.cell(row=current_row, column=col).alignment = left_alignment
                col += 1
                
                # Product Name
                ws.cell(row=current_row, column=col, value=product)
                ws.cell(row=current_row, column=col).border = thin_border
                ws.cell(row=current_row, column=col).alignment = left_alignment
                col += 1
                
                # Category
                ws.cell(row=current_row, column=col, value=category)
                ws.cell(row=current_row, column=col).border = thin_border
                ws.cell(row=current_row, column=col).alignment = center_alignment
                col += 1
                
                # Payout
                ws.cell(row=current_row, column=col, value=f"₹{payout:.2f}")
                ws.cell(row=current_row, column=col).border = thin_border
                ws.cell(row=current_row, column=col).alignment = right_alignment
                
                current_row += 1
            
            # Apply column widths
            ws.column_dimensions['A'].width = 20  # Category/Product Name
            ws.column_dimensions['B'].width = 12  # Items Count
            ws.column_dimensions['C'].width = 18  # Payout
            ws.column_dimensions['D'].width = 15  # Opening Stock
            ws.column_dimensions['E'].width = 15  # Received
            ws.column_dimensions['F'].width = 15  # Withdrawn
            ws.column_dimensions['G'].width = 15  # Closing Stock
            
            # Freeze panes for better navigation
            ws.freeze_panes = 'A4'
            
            logger.info(f"Daily Summary worksheet added successfully with {len(category_stats)} categories and {len(top_performers)} top performers")
            
        except Exception as e:
            logger.error(f"Failed to add Daily Summary worksheet: {str(e)}")
            # Continue without the summary worksheet - don't fail the entire export
    
    def test_api_endpoint(self, target_date):
        """
        Test method to manually test the API endpoint and see the response structure.
        This is useful for debugging the API integration.
        
        Args:
            target_date: The target date for testing
            
        Returns:
            API response data for inspection
        """
        try:
            logger.info(f"Testing API endpoint for date: {target_date}")
            summary_data = self._fetch_daily_sales_summary(target_date)
            
            if summary_data:
                logger.info("✅ API test successful!")
                logger.info(f"Response type: {type(summary_data)}")
                logger.info(f"Response content: {summary_data}")
                
                # Test processing
                processed_data = self._process_api_summary_data(summary_data)
                logger.info(f"Processed data: {processed_data}")
                
                return summary_data
            else:
                logger.error("❌ API test failed - no data returned")
                return None
                
        except Exception as e:
            logger.error(f"❌ API test failed with error: {str(e)}")
            return None
    
    def _process_api_summary_data(self, summary_data):
        """
        Process the API summary data into the format needed for the summary worksheet.
        
        Args:
            summary_data: Raw summary data from the API
            
        Returns:
            Dictionary with category statistics
        """
        try:
            category_stats = {}
            
            logger.info(f"Processing summary data of type: {type(summary_data)}")
            logger.info(f"Summary data content: {summary_data}")
            
            # Handle the specific API response structure from daily-sales-summary
            if isinstance(summary_data, dict):
                logger.info(f"Processing API response with keys: {list(summary_data.keys())}")
                
                # Check if this is the expected API response structure
                if 'category_breakdown' in summary_data and 'grand_total' in summary_data:
                    logger.info("Detected expected API response structure with category_breakdown")
                    
                    # Process category breakdown data
                    category_breakdown = summary_data.get('category_breakdown', {})
                    
                    for category, data in category_breakdown.items():
                        if isinstance(data, dict):
                            logger.info(f"Processing category {category}: {data}")
                            
                            # Map the API fields to our expected structure
                            category_stats[category] = {
                                'count': int(data.get('withdrawn_count', 0)),  # Number of items sold
                                'payout': float(data.get('withdrawn_amount', 0.0)),  # Sales amount
                                'opening_stock': int(data.get('opening_stock_count', 0)),  # Opening stock count
                                'received_stock': int(data.get('received_count', 0)),  # Received stock count
                                'withdrawn_stock': int(data.get('withdrawn_count', 0)),  # Withdrawn/sold count
                                'closing_stock': int(data.get('closing_stock_count', 0))  # Closing stock count
                            }
                            
                            logger.info(f"Processed {category}: {category_stats[category]}")
                    
                    # If no categories were found, create a summary from grand_total
                    if not category_stats:
                        logger.info("No categories found, using grand_total data")
                        grand_total = summary_data.get('grand_total', {})
                        if grand_total:
                            category_stats['Total'] = {
                                'count': int(grand_total.get('withdrawn_count', 0)),
                                'payout': float(grand_total.get('withdrawn_amount', 0.0)),
                                'opening_stock': int(grand_total.get('opening_stock_count', 0)),
                                'received_stock': int(grand_total.get('received_count', 0)),
                                'withdrawn_stock': int(grand_total.get('withdrawn_count', 0)),
                                'closing_stock': int(grand_total.get('closing_stock_count', 0))
                            }
                
                # Handle other dict formats (fallback)
                else:
                    logger.info("Processing alternative dict format")
                    for category, data in summary_data.items():
                        logger.info(f"Processing category {category}: {data}")
                        if isinstance(data, dict):
                            category_stats[category] = {
                                'count': int(data.get('count', 0)),
                                'payout': float(data.get('total_payout', 0.0)),
                                'opening_stock': int(data.get('total_opening_stock', 0)),
                                'received_stock': int(data.get('total_received_stock', 0)),
                                'withdrawn_stock': int(data.get('total_withdrawn_stock', 0)),
                                'closing_stock': int(data.get('total_closing_stock', 0))
                            }
            
            # Handle list format (legacy fallback)
            elif isinstance(summary_data, list):
                logger.info(f"Processing list format with {len(summary_data)} items")
                # If it's a list, process each item
                for i, item in enumerate(summary_data):
                    logger.info(f"Processing item {i}: {item}")
                    if isinstance(item, dict):
                        category = item.get('category', 'Unknown')
                        logger.info(f"Item category: {category}")
                        if category not in category_stats:
                            category_stats[category] = {
                                'count': 0,
                                'payout': 0.0,
                                'opening_stock': 0,
                                'received_stock': 0,
                                'withdrawn_stock': 0,
                                'closing_stock': 0
                            }
                        
                        # Extract data from the API response
                        category_stats[category]['count'] += 1
                        withdrawn_amount = item.get('withdrawn_amount', 0.0)
                        logger.info(f"Withdrawn amount for {category}: {withdrawn_amount}")
                        category_stats[category]['payout'] += float(withdrawn_amount)
                        
                        # Handle stock data - API might have different field names
                        for stock_type, api_field in [
                            ('opening_stock', 'opening_stock'),
                            ('received_stock', 'received_stock'),
                            ('withdrawn_stock', 'withdrawn_stock'),
                            ('closing_stock', 'closing_stock')
                        ]:
                            stock_value = item.get(api_field, 0)
                            logger.info(f"Stock value for {stock_type}: {stock_value} (type: {type(stock_value)})")
                            if isinstance(stock_value, (int, float)):
                                category_stats[category][stock_type] += stock_value
                            elif isinstance(stock_value, dict):
                                # If it's a JSON field, sum the values
                                category_stats[category][stock_type] += sum(stock_value.values())
            
            # If no categories were processed, try to handle unexpected data structure
            if not category_stats:
                logger.warning("No categories processed from API data, attempting to handle unexpected structure")
                if isinstance(summary_data, (list, dict)):
                    # Try to extract any useful information
                    if isinstance(summary_data, list) and len(summary_data) > 0:
                        # If it's a list but no categories found, create a default category
                        logger.info("Creating default category from list data")
                        category_stats['Unknown'] = {
                            'count': len(summary_data),
                            'payout': sum(float(item.get('withdrawn_amount', 0.0)) for item in summary_data if isinstance(item, dict)),
                            'opening_stock': 0,
                            'received_stock': 0,
                            'withdrawn_stock': 0,
                            'closing_stock': 0
                        }
                    elif isinstance(summary_data, dict):
                        # If it's a dict but no expected structure, try to extract totals
                        logger.info("Attempting to extract totals from dict data")
                        total_payout = float(summary_data.get('total_payout', 0.0))
                        if total_payout > 0:
                            category_stats['Total'] = {
                                'count': int(summary_data.get('total_count', 0)),
                                'payout': total_payout,
                                'opening_stock': int(summary_data.get('total_opening_stock', 0)),
                                'received_stock': int(summary_data.get('total_received_stock', 0)),
                                'withdrawn_stock': int(summary_data.get('total_withdrawn_stock', 0)),
                                'closing_stock': int(summary_data.get('total_closing_stock', 0))
                            }
            
            logger.info(f"Processed API summary data: {len(category_stats)} categories")
            for category, stats in category_stats.items():
                logger.debug(f"Category {category}: {stats}")
            
            return category_stats
            
        except Exception as e:
            logger.error(f"Failed to process API summary data: {str(e)}")
            return {}
    
    def _calculate_summary_from_results(self, results, payout_cache):
        """
        Calculate summary statistics from the main export results (fallback method).
        
        Args:
            results: The sales data results
            payout_cache: Cached payout values
            
        Returns:
            Dictionary with category statistics
        """
        try:
            category_stats = {}
            
            for item in results:
                category = item.category
                if category not in category_stats:
                    category_stats[category] = {
                        'count': 0,
                        'payout': 0.0,
                        'opening_stock': 0,
                        'received_stock': 0,
                        'withdrawn_stock': 0,
                        'closing_stock': 0
                    }
                
                category_stats[category]['count'] += 1
                category_stats[category]['payout'] += payout_cache.get(item.code, 0.0)
                
                # Sum stock quantities across all sizes
                for stock_type in ['opening_stock', 'received_stock', 'withdrawn_stock', 'closing_stock']:
                    stock_data = getattr(item, stock_type, {})
                    if stock_data:
                        category_stats[category][stock_type] += sum(stock_data.values())
            
            logger.info(f"Calculated summary from results: {len(category_stats)} categories")
            return category_stats
            
        except Exception as e:
            logger.error(f"Failed to calculate summary from results: {str(e)}")
            return {}
    
    def _apply_column_widths(self, ws, headers):
        """
        Apply optimized column widths for better readability.
        
        Args:
            ws: The worksheet to optimize
            headers: List of header names
        """
        try:
            from openpyxl.utils import get_column_letter
            
            # Define column widths
            column_widths = {
                'Date': 15,
                'Category': 15,
                'Code': 12,
                'Product': 30,
                'Opening Stock': 20,
                'Received Stock': 20,
                'Withdrawn Stock': 20,
                'Closing Stock': 20,
                'Total Sales Value': 18,
                'Created By': 15,
                'Created At': 20,
                'Last Updated By': 15,
                'Last Updated Date': 20
            }
            
            # Apply widths to columns
            for col, header in enumerate(headers, 1):
                column_letter = get_column_letter(col)
                width = column_widths.get(header, 15)  # Default width
                ws.column_dimensions[column_letter].width = width
                
        except Exception as e:
            logger.error(f"Column width optimization failed: {e}")
    
    def _apply_worksheet_styling(self, ws):
        """
        Apply enhanced worksheet styling.
        
        Args:
            ws: The worksheet to style
        """
        try:
            # Set print area and page setup
            ws.page_setup.fitToPage = True
            ws.page_setup.fitToHeight = 1
            ws.page_setup.fitToWidth = 1
            
            # Set page orientation to landscape
            ws.page_setup.orientation = 'landscape'
            
            # Set margins
            ws.page_setup.leftMargin = 0.6
            ws.page_setup.rightMargin = 0.6
            ws.page_setup.topMargin = 0.6
            ws.page_setup.bottomMargin = 0.6
            
            # Set tab color
            ws.sheet_properties.tabColor = "2F75B5"
            
            # Set default row height
            ws.sheet_properties.defaultRowHeight = 18
            
            # Enable grid lines
            ws.sheet_view.showGridLines = True
            
        except Exception as e:
            logger.error(f"Worksheet styling failed: {e}")
    
    def _apply_conditional_formatting(self, ws, total_rows, stock_columns=None):
        """
        Apply conditional formatting to improve data visualization.
        
        Args:
            ws: The worksheet to format
            total_rows: Total number of data rows
            stock_columns: List of stock column indices (optional)
        """
        try:
            from openpyxl.formatting.rule import ColorScaleRule, CellIsRule
            from openpyxl.styles import PatternFill
            
            if total_rows > 1:
                # Apply color scale to sales value column
                # Adjust range based on whether we have subheadings
                start_row = 3 if stock_columns else 2
                sales_value_range = f"I{start_row}:I{total_rows}"  # Assuming sales value is column I
                color_scale = ColorScaleRule(
                    start_type='min', start_value=0, start_color='FF0000',  # Red for low sales
                    mid_type='percentile', mid_value=50, mid_color='FFFF00',  # Yellow for medium
                    end_type='max', end_value=None, end_color='00FF00'  # Green for high sales
                )
                ws.conditional_formatting.add(sales_value_range, color_scale)
                
        except ImportError:
            # If conditional formatting is not available, skip it
            logger.warning("Conditional formatting not available, skipping advanced styling")
        except Exception as e:
            # Log any errors but don't fail the export
            logger.error(f"Conditional formatting failed: {e}")
    
    @classmethod
    def validate_export_params(cls, fields: str, limit: int) -> tuple:
        """
        Validate export parameters and return sanitized values.
        
        Args:
            fields: Field level to validate
            limit: Limit to validate
            
        Returns:
            Tuple of (fields, limit)
        """
        # Validate fields
        if fields not in cls.FIELD_CONFIGS:
            fields = 'detailed'
        
        # Validate limit
        try:
            limit = int(limit)
            if limit <= 0:
                limit = 1000
        except (ValueError, TypeError):
            limit = 1000
        
        return fields, limit
