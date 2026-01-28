import csv
import io
import logging
from datetime import datetime
from typing import List, Dict, Any, Optional, Union
from django.http import HttpResponse
from django.utils import timezone
from django.db.models import QuerySet
from django.core.exceptions import ValidationError
from .models import Inventory, InventoryVariant

logger = logging.getLogger(__name__)


class InventoryExportService:
    """
    Dedicated service class for handling inventory exports in various formats.
    Supports CSV, Excel, and JSON exports with configurable field levels and formats.
    """
    
    # Export field configurations
    FIELD_CONFIGS = {
        'minimal': [
            'id', 'code', 'product', 'category', 'brand', 'variant_count'
        ],
        'basic': [
            'id', 'code', 'product', 'description', 'category', 'brand', 
            'type', 'flavor', 'created_date', 'variant_count'
        ],
        'detailed': [
            'id', 'code', 'product', 'description', 'category', 'brand', 
            'type', 'flavor', 'tags', 'created_by', 'created_date', 
            'last_updated_by', 'last_updated_date', 'variant_count'
        ],
        'comprehensive': [
            'id', 'code', 'product', 'description', 'category', 'brand', 
            'type', 'flavor', 'tags', 'created_by', 'created_date', 
            'last_updated_by', 'last_updated_date'
        ]
    }
    
    # CSV headers for different field levels
    CSV_HEADERS = {
        'minimal': ['ID', 'Code', 'Product', 'Category', 'Brand', 'Variant Count'],
        'basic': [
            'ID', 'Code', 'Product', 'Description', 'Category', 'Brand', 
            'Type', 'Flavor', 'Created Date', 'Variant Count'
        ],
        'detailed': [
            'ID', 'Code', 'Product', 'Description', 'Category', 'Brand', 
            'Type', 'Flavor', 'Tags', 'Created By', 'Created Date', 
            'Last Updated By', 'Last Updated Date', 'Variant Count'
        ],
        'comprehensive': [
            'Product', 'Description', 'Category', 'Brand', 
            'Type', 'Flavor', 'Tags', 'Created By', 'Created Date', 'Last Updated By', 'Last Updated Date',
            'Variant Size', 'Variant Price', 'Variant Stock', 'Variant Value', 
            'Variant Threshold', 'Variant Status', 'Variant Last Updated'
        ]
    }
    
    def __init__(self, queryset: QuerySet):
        """
        Initialize the export service with a queryset.
        
        Args:
            queryset: The Inventory queryset to export
        """
        self.queryset = queryset
        self._validate_queryset()
    
    def _validate_queryset(self):
        """Validate that the queryset contains Inventory objects."""
        if not self.queryset.exists():
            return
        
        first_item = self.queryset.first()
        if not isinstance(first_item, Inventory):
            raise ValidationError("Queryset must contain Inventory objects")
    
    def export_to_json(self, fields: str = 'basic', limit: int = 500) -> Dict[str, Any]:
        """
        Export inventory data to JSON format.
        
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
                        'id': item.id,
                        'code': item.code,
                        'product': item.product,
                        'category': item.category,
                        'brand': item.brand,
                        'variant_count': item.variants.count()
                    })
            elif fields == 'detailed':
                # Use serializer for detailed fields
                from .serializers import InventorySerializer
                serializer = InventorySerializer(results, many=True)
                export_data = serializer.data
            else:  # basic
                export_data = []
                for item in results:
                    export_data.append({
                        'id': item.id,
                        'code': item.code,
                        'product': item.product,
                        'description': item.description,
                        'category': item.category,
                        'brand': item.brand,
                        'type': item.type.name if item.type else None,
                        'flavor': item.flavor.name if item.flavor else None,
                        'created_date': item.created_date,
                        'variant_count': item.variants.count()
                    })
            
            return {
                'export_format': 'json',
                'fields': fields,
                'count': len(export_data),
                'limit': limit,
                'data': export_data
            }
            
        except Exception as e:
            logger.error(f"JSON export failed: {str(e)}")
            raise
    
    def export_to_csv(self, fields: str = 'basic', limit: int = 1000) -> HttpResponse:
        """
        Export inventory data to CSV format.
        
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
                headers={'Content-Disposition': f'attachment; filename="inventory_export_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'}
            )
            
            # Use UTF-8 BOM for Excel compatibility
            response.write('\ufeff')
            
            # Create CSV writer
            csv_writer = csv.writer(response)
            
            # Write headers
            headers = self.CSV_HEADERS.get(fields, self.CSV_HEADERS['basic'])
            csv_writer.writerow(headers)
            
            # Write data rows
            for item in results:
                if fields == 'minimal':
                    row = [
                        item.id, item.code, item.product, item.category, 
                        item.brand, item.variants.count()
                    ]
                else:  # basic or detailed
                    row = [
                        item.id, item.code, item.product, 
                        self._safe_str(item.description),
                        item.category, item.brand,
                        self._safe_str(item.type.name if item.type else None),
                        self._safe_str(item.flavor.name if item.flavor else None)
                    ]
                    
                    if fields == 'detailed':
                        row.extend([
                            self._safe_str('; '.join(item.tags) if item.tags else None),
                            self._safe_str(item.created_by.username if item.created_by else None),
                            self._safe_str(item.created_date),
                            self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                            self._safe_str(item.last_updated_date)
                        ])
                    
                    row.append(item.variants.count())
                
                csv_writer.writerow(row)
            
            return response
            
        except Exception as e:
            logger.error(f"CSV export failed: {str(e)}")
            raise
    
    def export_to_comprehensive_csv(self, limit: int = 2000) -> HttpResponse:
        """
        Export inventory data to comprehensive CSV format with variant details.
        
        Args:
            limit: Maximum number of items to export
            
        Returns:
            HTTP response with comprehensive CSV file
        """
        try:
            # Apply limit
            results = self.queryset[:limit]
            
            # Create CSV response
            response = HttpResponse(
                content_type='text/csv; charset=utf-8',
                headers={'Content-Disposition': f'attachment; filename="inventory_comprehensive_export_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'}
            )
            
            # Use UTF-8 BOM for Excel compatibility
            response.write('\ufeff')
            
            # Create CSV writer
            csv_writer = csv.writer(response)
            
            # Write comprehensive headers
            headers = self.CSV_HEADERS['comprehensive']
            csv_writer.writerow(headers)
            
            # Write data rows with variant details
            for item in results:
                if item.variants.exists():
                    # Write one row per variant with clear product identification
                    for variant in item.variants.all():
                        row = [
                            f"{item.product} | {variant.size}",  # Combined product + variant identifier
                            self._safe_str(item.description),
                            item.category, item.brand,
                            self._safe_str(item.type.name if item.type else None),
                            self._safe_str(item.flavor.name if item.flavor else None),
                            self._safe_str('; '.join(item.tags) if item.tags else None),
                            self._safe_str(item.created_by.username if item.created_by else None),
                            self._safe_str(item.created_date),
                            self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                            self._safe_str(item.last_updated_date),
                            variant.size, str(variant.price),
                            variant.stock, str(variant.value), variant.threshold,
                            variant.status,
                            self._safe_str(variant.last_updated_date)
                        ]
                        csv_writer.writerow(row)
                else:
                    # Write row for inventory item without variants
                    row = [
                        f"{item.product} (No Variants)",  # Clear indicator for items without variants
                        self._safe_str(item.description),
                        item.category, item.brand,
                        self._safe_str(item.type.name if item.type else None),
                        self._safe_str(item.flavor.name if item.flavor else None),
                        self._safe_str('; '.join(item.tags) if item.tags else None),
                        self._safe_str(item.created_by.username if item.created_by else None),
                        self._safe_str(item.created_date),
                        self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                        self._safe_str(item.last_updated_date),
                        '', '', '', '', '', '', ''  # Empty variant fields
                    ]
                    csv_writer.writerow(row)
            
            return response
            
        except Exception as e:
            logger.error(f"Comprehensive CSV export failed: {str(e)}")
            raise
    
    def export_to_grouped_csv(self, limit: int = 2000) -> HttpResponse:
        """
        Export inventory data to grouped CSV format with product info in first row.
        
        Args:
            limit: Maximum number of items to export
            
        Returns:
            HTTP response with grouped CSV file
        """
        try:
            # Apply limit
            results = self.queryset[:limit]
            
            # Create CSV response
            response = HttpResponse(
                content_type='text/csv; charset=utf-8',
                headers={'Content-Disposition': f'attachment; filename="inventory_grouped_export_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'}
            )
            
            # Use UTF-8 BOM for Excel compatibility
            response.write('\ufeff')
            
            # Create CSV writer
            csv_writer = csv.writer(response)
            
            # Write headers
            headers = self.CSV_HEADERS['comprehensive']
            csv_writer.writerow(headers)
            
            # Write data rows with grouped structure
            for item in results:
                if item.variants.exists():
                    # Write product header row
                    product_header_data = [
                        f"🍾 {item.product}",  # Add bottle icon for liquor products
                        self._safe_str(item.description),
                        item.category, item.brand,
                        self._safe_str(item.type.name if item.type else None),
                        self._safe_str(item.flavor.name if item.flavor else None),
                        self._safe_str('; '.join(item.tags) if item.tags else None),
                        self._safe_str(item.created_by.username if item.created_by else None),
                        self._safe_str(item.created_date),
                        self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                        self._safe_str(item.last_updated_date),
                        f"Variants: {item.variants.count()}",  # Show variant count
                        '', '', '', '', '', '', ''  # Empty variant fields
                    ]
                    csv_writer.writerow(product_header_data)
                    
                    # Write variant rows with indentation indicators
                    for variant in item.variants.all():
                        variant_data = [
                            f"  └─ {variant.size}",  # Indented variant indicator
                            '',  # Empty description for variants
                            '', '', '', '', '', '', '', '', '',  # Empty product fields
                            variant.size, str(variant.price),
                            variant.stock, str(variant.value), variant.threshold,
                            variant.status,
                            self._safe_str(variant.last_updated_date)
                        ]
                        csv_writer.writerow(variant_data)
                    
                    # Add separator row between product groups
                    separator_data = [''] * len(headers)
                    csv_writer.writerow(separator_data)
                    
                else:
                    # Write row for inventory item without variants
                    row = [
                        f"{item.product} (No Variants)",  # Clear indicator for items without variants
                        self._safe_str(item.description),
                        item.category, item.brand,
                        self._safe_str(item.type.name if item.type else None),
                        self._safe_str(item.flavor.name if item.flavor else None),
                        self._safe_str('; '.join(item.tags) if item.tags else None),
                        self._safe_str(item.created_by.username if item.created_by else None),
                        self._safe_str(item.created_date),
                        self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                        self._safe_str(item.last_updated_date),
                        '', '', '', '', '', '', ''  # Empty variant fields
                    ]
                    csv_writer.writerow(row)
            
            return response
            
        except Exception as e:
            logger.error(f"Grouped CSV export failed: {str(e)}")
            raise
    
    def export_to_excel(self, format_type: str = 'grouped', limit: int = 2000) -> HttpResponse:
        """
        Export inventory data to Excel format with enhanced spacing and styling.
        
        Args:
            format_type: 'grouped' or 'expanded'
            limit: Maximum number of items to export
            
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
            except ImportError as import_error:
                logger.warning(f"openpyxl not available: {import_error}, falling back to CSV export")
                if format_type == 'grouped':
                    return self.export_to_grouped_csv(limit)
                else:
                    return self.export_to_comprehensive_csv(limit)
            
            # Apply limit
            results = self.queryset[:limit]
            
            # Create workbook and worksheet
            wb = Workbook()
            ws = wb.active
            ws.title = "Inventory Export"
            
            # Headers
            headers = self.CSV_HEADERS['comprehensive']
            
            # Create enhanced header styling with professional colors
            header_font = Font(bold=True, color="FFFFFF", size=12)
            header_fill = PatternFill(start_color="2F75B5", end_color="2F75B5", fill_type="solid")
            
            # Define border style
            thin_border = Border(
                left=Side(style='thin'),
                right=Side(style='thin'),
                top=Side(style='thin'),
                bottom=Side(style='thin')
            )
            
            # Center alignment for headers
            header_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            
            # Write headers with enhanced styling
            for col, header in enumerate(headers, 1):
                cell = ws.cell(row=1, column=col, value=header)
                cell.font = header_font
                cell.fill = header_fill
                cell.border = thin_border
                cell.alignment = header_alignment
            
            # Set header row height to 30 for balanced visibility
            ws.row_dimensions[1].height = 30
            
            # Write data rows with alternating row colors and borders
            current_row = 2
            
            # Define alternating row colors
            light_fill = PatternFill(start_color="F2F2F2", end_color="F2F2F2", fill_type="solid")
            white_fill = PatternFill(start_color="FFFFFF", end_color="FFFFFF", fill_type="solid")
            
            # Data alignment styles
            data_alignment = Alignment(horizontal='left', vertical='center', wrap_text=True)
            center_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            description_alignment = Alignment(horizontal='left', vertical='top', wrap_text=True)
            
            # Process data rows
            for item in results:
                if item.variants.exists():
                    if format_type == 'grouped':
                        # Write product header row (merged cells for product info)
                        product_header_data = [
                            f"🍾 {item.product}",  # Add bottle icon for liquor products
                            self._safe_str(item.description),
                            item.category, item.brand,
                            self._safe_str(item.type.name if item.type else None),
                            self._safe_str(item.flavor.name if item.flavor else None),
                            self._safe_str('; '.join(item.tags) if item.tags else None),
                            self._safe_str(item.created_by.username if item.created_by else None),
                            self._safe_str(item.created_date),
                            self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                            self._safe_str(item.last_updated_date),
                            f"Variants: {item.variants.count()}",  # Show variant count
                            '', '', '', '', '', '', ''  # Empty variant fields
                        ]
                        
                        # Apply special styling to product header row
                        product_header_fill = PatternFill(start_color="E6F3FF", end_color="E6F3FF", fill_type="solid")  # Light blue for product rows
                        product_header_font = Font(bold=True, color="2F75B5", size=11)  # Blue bold text for product rows
                        
                        for col, value in enumerate(product_header_data, 1):
                            cell = ws.cell(row=current_row, column=col, value=value)
                            cell.border = thin_border
                            cell.fill = product_header_fill
                            cell.font = product_header_font
                            
                            # Apply specific alignments
                            if col in [1, 12, 13, 14, 15, 16, 18]:  # Product, Size, Price, Stock, Value, Threshold, Status (adjusted indices)
                                cell.alignment = center_alignment
                            elif col == 2:  # Description column - special handling (now column 2 instead of 4)
                                cell.alignment = description_alignment  # Top alignment for better readability
                                # Set row height based on description length
                                if value and len(str(value)) > 60:
                                    content_length = len(str(value))
                                    if content_length > 120:
                                        ws.row_dimensions[current_row].height = 35  # Balanced height for very long descriptions
                                    elif content_length > 80:
                                        ws.row_dimensions[current_row].height = 28  # Balanced height for long descriptions
                                    else:
                                        ws.row_dimensions[current_row].height = 24  # Balanced height for medium descriptions
                                    logger.info(f"Row {current_row} height set to {ws.row_dimensions[current_row].height} for description")
                                else:
                                    ws.row_dimensions[current_row].height = 20  # Standard height for short descriptions
                            else:
                                cell.alignment = data_alignment
                        
                        current_row += 1
                        
                        # Write variant rows with indentation indicators
                        for variant in item.variants.all():
                            variant_data = [
                                f"  └─ {variant.size}",  # Indented variant indicator
                                '',  # Empty description for variants
                                '', '', '', '', '', '', '', '', '',  # Empty product fields
                                variant.size, str(variant.price),
                                variant.stock, str(variant.value), variant.threshold,
                                variant.status,
                                self._safe_str(variant.last_updated_date)
                            ]
                            
                            # Apply styling to variant row
                            row_fill = light_fill if current_row % 2 == 0 else white_fill
                            variant_font = Font(color="666666", size=10)  # Gray text for variants
                            
                            for col, value in enumerate(variant_data, 1):
                                cell = ws.cell(row=current_row, column=col, value=value)
                                cell.border = thin_border
                                cell.fill = row_fill
                                cell.font = variant_font
                                
                                if col in [1, 12, 13, 14, 15, 16, 18]:  # Product, Size, Price, Stock, Value, Threshold, Status (adjusted indices)
                                    cell.alignment = center_alignment
                                elif col == 2:  # Description column (now column 2 instead of 4)
                                    cell.alignment = description_alignment  # Top alignment for better readability
                                    ws.row_dimensions[current_row].height = 20
                                else:
                                    cell.alignment = data_alignment
                            
                            current_row += 1
                        
                        # Add separator row between product groups
                        separator_data = [''] * len(headers)
                        separator_fill = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")  # Gray separator
                        
                        for col, value in enumerate(separator_data, 1):
                            cell = ws.cell(row=current_row, column=col, value=value)
                            cell.border = thin_border
                            cell.fill = separator_fill
                        
                        current_row += 1
                        
                    else:  # expanded format
                        # Write one row per variant with clear product identification
                        for variant in item.variants.all():
                            row_data = [
                                f"{item.product} | {variant.size}",  # Combined product + variant identifier
                                self._safe_str(item.description),
                                item.category, item.brand,
                                self._safe_str(item.type.name if item.type else None),
                                self._safe_str(item.flavor.name if item.flavor else None),
                                self._safe_str('; '.join(item.tags) if item.tags else None),
                                self._safe_str(item.created_by.username if item.created_by else None),
                                self._safe_str(item.created_date),
                                self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                                self._safe_str(item.last_updated_date),
                                variant.size, str(variant.price),
                                variant.stock, str(variant.value), variant.threshold,
                                variant.status,
                                self._safe_str(variant.last_updated_date)
                            ]
                            
                            # Apply styling to data row
                            row_fill = light_fill if current_row % 2 == 0 else white_fill
                            for col, value in enumerate(row_data, 1):
                                cell = ws.cell(row=current_row, column=col, value=value)
                                cell.border = thin_border
                                cell.fill = row_fill
                                
                                if col in [1, 12, 13, 14, 15, 16, 18]:  # Product, Size, Price, Stock, Value, Threshold, Status (adjusted indices)
                                    cell.alignment = center_alignment
                                elif col == 2:  # Description column (now column 2 instead of 4)
                                    cell.alignment = description_alignment  # Top alignment for better readability
                                    # Set row height based on description length
                                    if value and len(str(value)) > 60:
                                        content_length = len(str(value))
                                        if content_length > 120:
                                            ws.row_dimensions[current_row].height = 35  # Balanced height for very long descriptions
                                        elif content_length > 80:
                                            ws.row_dimensions[current_row].height = 28  # Balanced height for long descriptions
                                        else:
                                            ws.row_dimensions[current_row].height = 24  # Balanced height for medium descriptions
                                        logger.info(f"Row {current_row} height set to {ws.row_dimensions[current_row].height} for description")
                                    else:
                                        ws.row_dimensions[current_row].height = 20  # Standard height for short descriptions
                                else:
                                    cell.alignment = data_alignment
                            
                            current_row += 1
                else:
                    # Write row for inventory item without variants
                    row_data = [
                        f"{item.product} (No Variants)",  # Clear indicator for items without variants
                        self._safe_str(item.description),
                        item.category, item.brand,
                        self._safe_str(item.type.name if item.type else None),
                        self._safe_str(item.flavor.name if item.flavor else None),
                        self._safe_str('; '.join(item.tags) if item.tags else None),
                        self._safe_str(item.created_by.username if item.created_by else None),
                        self._safe_str(item.created_date),
                        self._safe_str(item.last_updated_by.username if item.last_updated_by else None),
                        self._safe_str(item.last_updated_date),
                        '', '', '', '', '', '', ''  # Empty variant fields
                    ]
                    
                    # Apply styling to data row
                    row_fill = light_fill if current_row % 2 == 0 else white_fill
                    for col, value in enumerate(row_data, 1):
                        cell = ws.cell(row=current_row, column=col, value=value)
                        cell.border = thin_border
                        cell.fill = row_fill
                        
                        if col in [1, 12, 13, 14, 15, 16, 18]:  # Product, Size, Price, Value, Threshold, Status (adjusted indices)
                            cell.alignment = center_alignment
                        elif col == 2:  # Description column (now column 2 instead of 4)
                            cell.alignment = description_alignment  # Top alignment for better readability
                            # Set row height based on description length
                            if value and len(str(value)) > 60:
                                content_length = len(str(value))
                                if content_length > 120:
                                    ws.row_dimensions[current_row].height = 35  # Balanced height for very long descriptions
                                elif content_length > 80:
                                    ws.row_dimensions[current_row].height = 28  # Balanced height for long descriptions
                                else:
                                    ws.row_dimensions[current_row].height = 24  # Balanced height for medium descriptions

                            else:
                                ws.row_dimensions[current_row].height = 20  # Standard height for short descriptions
                        else:
                            cell.alignment = data_alignment
                    
                    current_row += 1
            
            # Set minimum row height for all data rows
            for row_num in range(2, current_row):
                current_height = ws.row_dimensions[row_num].height
                if not current_height or current_height < 18:
                    ws.row_dimensions[row_num].height = 18

            
            # Force apply row heights for better spacing
            self._force_apply_row_heights(ws, current_row)
            
            # Freeze the header row
            ws.freeze_panes = 'A2'
            
            # Apply column width optimization
            self._apply_enhanced_column_widths(ws, headers)
            
            # Apply worksheet styling
            self._apply_enhanced_worksheet_styling(ws)
            
            # Apply conditional formatting for better data visualization
            self._apply_conditional_formatting(ws, current_row)
            
            # Verify all styling was applied correctly
            self._verify_styling_applied(ws, headers, current_row)
            
            # Save to bytes
            excel_file = io.BytesIO()
            wb.save(excel_file)
            excel_file.seek(0)
            
            # Create response
            response = HttpResponse(
                excel_file.getvalue(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            
            filename = f"inventory_{format_type}_export_{timezone.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            
            return response
            
        except Exception as e:
            logger.error(f"Excel export failed: {str(e)}")
            # Fallback to CSV export
            try:
                if format_type == 'grouped':
                    return self.export_to_grouped_csv(limit)
                else:
                    return self.export_to_comprehensive_csv(limit)
            except Exception as csv_error:
                logger.error(f"CSV fallback also failed: {csv_error}")
                raise
    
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
    
    @classmethod
    def validate_export_params(cls, fields: str, limit: int, format_type: str = None) -> tuple:
        """
        Validate export parameters and return sanitized values.
        
        Args:
            fields: Field level to validate
            limit: Limit to validate
            format_type: Format type to validate (for Excel exports)
            
        Returns:
            Tuple of (fields, limit, format_type)
        """
        # Validate fields
        if fields not in cls.FIELD_CONFIGS:
            fields = 'basic'
        
        # Validate limit
        try:
            limit = int(limit)
            if limit <= 0:
                limit = 1000
        except (ValueError, TypeError):
            limit = 1000
        
        # Validate format_type
        if format_type and format_type not in ['grouped', 'expanded']:
            format_type = 'grouped'
        
        return fields, limit, format_type
    
    def _apply_enhanced_column_widths(self, ws, headers):
        """
        Apply enhanced column widths with guaranteed spacing improvements.
        
        Args:
            ws: The worksheet to optimize
            headers: List of header names
        """
        try:
            from openpyxl.utils import get_column_letter
            logger.info(f"Applying enhanced column widths for {len(headers)} columns")
            
            # Define guaranteed widths for better spacing
            column_widths = {
                'Product': 25,           # Balanced width for product names
                'Description': 40,       # Generous but balanced width for descriptions
                'Category': 10,          # Balanced width for categories
                'Brand': 15,             # Balanced width for brands
                'Type': 15,              # Balanced width for types
                'Flavor': 10,            # Balanced width for flavors
                'Tags': 15,              # Balanced width for tags
                'Created By': 12,        # Balanced width for usernames
                'Created Date': 25,      # Balanced width for dates
                'Last Updated By': 10,   # Balanced width for usernames
                'Last Updated Date': 25, # Balanced width for dates
                'Variant Size': 10,      # Balanced width for sizes
                'Variant Price': 10,     # Balanced width for prices
                'Variant Stock': 10,     # Balanced width for stock numbers
                'Variant Value': 25,     # Balanced width for values
                'Variant Threshold': 10, # Balanced width for thresholds
                'Variant Status': 10,    # Balanced width for status
                'Variant Last Updated': 25 # Balanced width for dates
            }
            
            # Apply guaranteed widths to all columns
            for col, header in enumerate(headers, 1):
                column_letter = get_column_letter(col)
                
                # Get the guaranteed width for this column
                width = column_widths.get(header, 40)  # Default to 40 for unknown columns
                
                # For Description column, make it wider if content suggests it, but keep it balanced
                if header == 'Description':
                    # Check actual content length and adjust proportionally
                    max_content_length = self._get_max_content_length_for_column(col)
                    if max_content_length > width:
                        # Add proportional padding (not too much to avoid stretching)
                        padding = min(max_content_length * 0.3, 25)  # 30% padding, max 25 chars
                        width = min(max_content_length + padding, 69)  # Cap at 120 for balance
                        # Width adjusted based on content length
                
                # For Tags column, also check content length but keep it balanced
                elif header == 'Tags':
                    max_content_length = self._get_max_content_length_for_column(col)
                    if max_content_length > width:
                        # Add proportional padding for tags
                        padding = min(max_content_length * 0.25, 20)  # 25% padding, max 20 chars
                        width = min(max_content_length + padding, 10)  # Cap at 80 for balance
                
                # Apply the width directly
                ws.column_dimensions[column_letter].width = width
            
        except Exception as e:
            logger.error(f"Enhanced column width optimization failed: {e}")
    
    def _get_max_content_length_for_column(self, column_index):
        """
        Calculate the maximum content length for a specific column to determine optimal width.
        
        Args:
            column_index: The column index (1-based)
            
        Returns:
            Maximum content length found in the column
        """
        try:
            max_length = 0
            
            # Check header length first
            headers = self.CSV_HEADERS['comprehensive']
            if column_index <= len(headers):
                header_length = len(str(headers[column_index - 1]))
                max_length = max(max_length, header_length)
            
            # Check data content length
            results = self.queryset[:100]  # Check first 100 items for performance
            
            for item in results:
                if column_index == 1:  # Product
                    content_length = len(str(item.product))
                elif column_index == 2:  # Description
                    content_length = len(str(item.description or ''))
                elif column_index == 3:  # Category
                    content_length = len(str(item.category))
                elif column_index == 4:  # Brand
                    content_length = len(str(item.brand))
                elif column_index == 5:  # Type
                    content_length = len(str(item.type.name if item.type else ''))
                elif column_index == 6:  # Flavor
                    content_length = len(str(item.flavor.name if item.flavor else ''))
                elif column_index == 7:  # Tags
                    tags_str = '; '.join(item.tags) if item.tags else ''
                    content_length = len(str(tags_str))
                elif column_index == 8:  # Created By
                    content_length = len(str(item.created_by.username if item.created_by else ''))
                elif column_index == 9:  # Created Date
                    content_length = len(str(item.created_date))
                elif column_index == 10:  # Last Updated By
                    content_length = len(str(item.last_updated_by.username if item.last_updated_by else ''))
                elif column_index == 11:  # Last Updated Date
                    content_length = len(str(item.last_updated_date))
                else:
                    # For variant columns, check variants
                    if item.variants.exists():
                        for variant in item.variants.all()[:5]:  # Check first 5 variants
                            if column_index == 12:  # Variant Size
                                content_length = len(str(variant.size))
                            elif column_index == 13:  # Variant Price
                                content_length = len(str(variant.price))
                            elif column_index == 14:  # Variant Stock
                                content_length = len(str(variant.stock))
                            elif column_index == 15:  # Variant Value
                                content_length = len(str(variant.value))
                            elif column_index == 16:  # Variant Threshold
                                content_length = len(str(variant.threshold))
                            elif column_index == 17:  # Variant Status
                                content_length = len(str(variant.status))
                            elif column_index == 18:  # Variant Last Updated
                                content_length = len(str(variant.last_updated_date))
                            else:
                                content_length = 0
                            
                            max_length = max(max_length, content_length)
                            break  # Only check first variant for performance
                    else:
                        content_length = 0
                
                max_length = max(max_length, content_length)
            
            logger.info(f"Column {column_index} max content length: {max_length}")
            return max_length
            
        except Exception as e:
            logger.warning(f"Error calculating content length for column {column_index}: {e}")
            return 0
    
    def _apply_conditional_formatting(self, ws, total_rows):
        """
        Apply conditional formatting to improve data visualization.
        
        Args:
            ws: The worksheet to format
            total_rows: Total number of data rows
        """
        try:
            from openpyxl.formatting.rule import ColorScaleRule, CellIsRule
            from openpyxl.styles import PatternFill
            logger.info(f"Applying conditional formatting to {total_rows} rows")
            
            # Apply color scale to stock column (column M, index 13)
            if total_rows > 1:
                stock_range = f"M2:M{total_rows}"
                # Green to red color scale for stock levels
                color_scale = ColorScaleRule(
                    start_type='min', start_value=0, start_color='FF0000',  # Red for low stock
                    mid_type='percentile', mid_value=50, mid_color='FFFF00',  # Yellow for medium
                    end_type='max', end_value=None, end_color='00FF00'  # Green for high stock
                )
                ws.conditional_formatting.add(stock_range, color_scale)
                
                # Apply conditional formatting to price column (column L)
                price_range = f"L2:L{total_rows}"
                # Highlight high-cost items
                high_cost_rule = CellIsRule(
                    operator='greaterThan',
                    formula=['100'],  # Highlight items costing more than 100
                    stopIfTrue=True,
                    fill=PatternFill(start_color='FFE6CC', end_color='FFE6CC', fill_type='solid')
                )
                ws.conditional_formatting.add(price_range, high_cost_rule)
                
                # Apply conditional formatting to threshold column (column P)
                threshold_range = f"P2:P{total_rows}"
                # Highlight items below threshold
                below_threshold_rule = CellIsRule(
                    operator='lessThan',
                    formula=['10'],  # Highlight items with threshold less than 10
                    stopIfTrue=True,
                    fill=PatternFill(start_color='FFCCCC', end_color='FFCCCC', fill_type='solid')
                )
                ws.conditional_formatting.add(threshold_range, below_threshold_rule)
                
        except ImportError as e:
            # If conditional formatting is not available, skip it
            logger.warning(f"Conditional formatting not available: {e}, skipping advanced styling")
        except Exception as e:
            # Log any errors but don't fail the export
            logger.error(f"Conditional formatting failed: {e}")
    
    def _apply_enhanced_worksheet_styling(self, ws):
        """
        Apply enhanced worksheet styling with guaranteed spacing improvements.
        
        Args:
            ws: The worksheet to style
        """
        try:
            from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
            from openpyxl.utils import get_column_letter
            # Set print area and page setup for better printing
            ws.page_setup.fitToPage = True
            ws.page_setup.fitToHeight = 1
            ws.page_setup.fitToWidth = 1
            
            # Set page orientation to landscape for better fit
            ws.page_setup.orientation = 'landscape'  # Use string instead of attribute
            
            # Set balanced margins for better spacing
            ws.page_setup.leftMargin = 0.6  # Balanced margin for better spacing
            ws.page_setup.rightMargin = 0.6  # Balanced margin for better spacing
            ws.page_setup.topMargin = 0.6    # Balanced margin for better spacing
            ws.page_setup.bottomMargin = 0.6 # Balanced margin for better spacing
            
            # Set tab color to match header
            ws.sheet_properties.tabColor = "2F75B5"
            
            # Set default row height for balanced overall spacing
            ws.sheet_properties.defaultRowHeight = 18  # Balanced default height
            
            # Enable grid lines for better visual separation
            ws.sheet_view.showGridLines = True
            
        except Exception as e:
            logger.error(f"Enhanced worksheet styling failed: {e}")
    
    def _force_apply_row_heights(self, ws, total_rows):
        """
        Force apply balanced row heights to ensure proper spacing without stretching.
        
        Args:
            ws: The worksheet to modify
            total_rows: Total number of rows in the worksheet
        """
        try:
            from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
            from openpyxl.utils import get_column_letter
            # Ensure header row has proper height
            if ws.row_dimensions[1].height < 30:
                ws.row_dimensions[1].height = 30  # Balanced header height
            
            # Force balanced heights for all data rows
            for row_num in range(2, total_rows + 1):
                current_height = ws.row_dimensions[row_num].height
                if not current_height or current_height < 18:
                    ws.row_dimensions[row_num].height = 18
                elif current_height > 40:  # Prevent rows from becoming too tall
                    ws.row_dimensions[row_num].height = 35
            
        except Exception as e:
            logger.error(f"Force applying balanced row heights failed: {e}")
    
    def _verify_styling_applied(self, ws, headers, total_rows):
        """
        Verify that all styling and spacing improvements were applied correctly.
        
        Args:
            ws: The worksheet to verify
            headers: List of headers
            total_rows: Total number of rows
        """
        try:
            from openpyxl.utils import get_column_letter
            
            # Verify header row height
            header_height = ws.row_dimensions[1].height
            if header_height < 30:
                logger.warning(f"Header row height too low: {header_height}, expected >= 30")
            
            # Verify column widths
            for col, header in enumerate(headers, 1):
                column_letter = get_column_letter(col)
                width = ws.column_dimensions[column_letter].width
                if not width:
                    logger.warning(f"Column {column_letter} ({header}) has no width set")
            
            # Verify data row heights
            for row_num in range(2, total_rows + 1):
                height = ws.row_dimensions[row_num].height
                if height and height < 18:
                    logger.warning(f"Row {row_num} height too low: {height}, expected >= 18")
            
        except Exception as e:
            logger.error(f"Styling verification failed: {e}")
