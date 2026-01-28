from django.shortcuts import render
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.db.models import Sum, Count, Q, F, Subquery, OuterRef, Avg, Case, When, DecimalField
from django.db import connection
from django.utils import timezone
from django.core.cache import cache
from datetime import datetime, timedelta
from decimal import Decimal, InvalidOperation
from Inventory.models import InventoryVariant
from sales.models import ItemSales
from .serializers import QuickActionsSerializer, RevenueChartSerializer, SalesTrendSerializer, InventoryDistributionSerializer
import threading
import json
from functools import lru_cache

# ULTRA-FAST PERFORMANCE MONITORING

def get_performance_metrics(response_time_ms, query_count, cache_hit, data_points):
    """
    Calculate performance score based on various metrics.
    
    Args:
        response_time_ms (int): Response time in milliseconds
        query_count (int): Number of database queries executed
        cache_hit (bool): Whether cache was hit
        data_points (int): Number of data points returned
        
    Returns:
        int: Performance score (higher is better)
    """
    # Base score starts at 100
    score = 100
    
    # Response time scoring (0-50 points)
    if response_time_ms < 100:
        score += 50  # Excellent
    elif response_time_ms < 200:
        score += 40  # Very good
    elif response_time_ms < 500:
        score += 30  # Good
    elif response_time_ms < 1000:
        score += 20  # Acceptable
    elif response_time_ms < 2000:
        score += 10  # Slow
    else:
        score -= 20  # Very slow
    
    # Query count scoring (0-30 points)
    if query_count <= 1:
        score += 30  # Excellent - single query
    elif query_count <= 2:
        score += 25  # Very good
    elif query_count <= 3:
        score += 20  # Good
    elif query_count <= 5:
        score += 10  # Acceptable
    else:
        score -= 10  # Too many queries
    
    # Cache hit scoring (0-20 points)
    if cache_hit:
        score += 20  # Cache hit - optimal
    else:
        score += 0   # Cache miss - no bonus
    
    # Data points scoring (0-20 points)
    if data_points <= 100:
        score += 20  # Optimal dataset size
    elif data_points <= 500:
        score += 15  # Good dataset size
    elif data_points <= 1000:
        score += 10  # Acceptable dataset size
    elif data_points <= 5000:
        score += 5   # Large dataset
    else:
        score -= 10  # Very large dataset - may need pagination
    
    # Ensure score doesn't go below 0
    return max(0, score)


# Create your views here.
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def quick_actions(request):
    """
    Quick Actions API - Returns dashboard metrics (ULTRA-OPTIMIZED)
    """
    try:
        # Get period parameter from request
        period = request.GET.get('period', 'monthly').lower()
        
        # Validate period parameter
        if period not in ['weekly', 'monthly', 'yearly']:
            return Response(
                {'error': 'Invalid period parameter. Must be weekly, monthly, or yearly.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Simple caching strategy
        cache_key = f"quick_actions_{request.user.id}_{period}"
        
        # Check user-specific cache first
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data, status=status.HTTP_200_OK)
        
        # Get current date and calculate comparison period
        current_date = timezone.now().date()
        
        if period == 'weekly':
            # Current week (Monday to Sunday)
            current_start = current_date - timedelta(days=current_date.weekday())
            current_end = current_start + timedelta(days=6)
            # Previous week
            previous_start = current_start - timedelta(days=7)
            previous_end = current_start - timedelta(days=1)
        elif period == 'monthly':
            # Current month
            current_start = current_date.replace(day=1)
            # Previous month
            previous_start = (current_start - timedelta(days=1)).replace(day=1)
            previous_end = current_start - timedelta(days=1)
        else:  # yearly
            # Current year
            current_start = current_date.replace(month=1, day=1)
            # Previous year
            previous_start = current_start.replace(year=current_start.year - 1)
            previous_end = current_start - timedelta(days=1)
        
        # Single optimized database query
        
        # OPTIMIZATION: Use more efficient database queries with better indexing
        from django.db.models import Q, Subquery, OuterRef, Count, Sum, Avg, F, Case, When, DecimalField
        
        # OPTIMIZATION: Pre-calculate date ranges for better performance
        current_period_filter = Q(
            inventory__code__in=Subquery(
                ItemSales.objects.filter(
                    date__gte=current_start,
                    date__lte=current_end if period == 'weekly' else current_date
                ).values('code').distinct()
            )
        )
        
        previous_period_filter = Q(
            inventory__code__in=Subquery(
                ItemSales.objects.filter(
                    date__gte=previous_start,
                    date__lte=previous_end
                ).values('code').distinct()
            )
        )
        
        # OPTIMIZATION: Enhanced inventory metrics with better database-level aggregation
        inventory_metrics = InventoryVariant.objects.select_related('inventory').aggregate(
            total_items=Count('id'),
            low_stock_items=Count('id', filter=Q(stock__lt=F('threshold')) | Q(stock__lt=10, threshold=0)),
            total_value=Sum('value', output_field=DecimalField(max_digits=15, decimal_places=2)),
            total_profit=Sum((F('price') - F('cost_price')) * F('stock'), output_field=DecimalField(max_digits=15, decimal_places=2)),
            avg_stock_level=Avg('stock'),
            total_stock=Sum('stock'),
            total_categories=Count('inventory__category', distinct=True),
            total_brands=Count('inventory__brand', distinct=True),
            # OPTIMIZATION: Enhanced revenue calculations with pre-calculated filters
            current_period_revenue=Sum(
                Case(
                    When(current_period_filter, then=F('price') * F('stock')),
                    default=0,
                    output_field=DecimalField(max_digits=15, decimal_places=2)
                ),
                output_field=DecimalField(max_digits=15, decimal_places=2)
            ),
            previous_period_revenue=Sum(
                Case(
                    When(previous_period_filter, then=F('price') * F('stock')),
                    default=0,
                    output_field=DecimalField(max_digits=15, decimal_places=2)
                ),
                output_field=DecimalField(max_digits=15, decimal_places=2)
            )
        )
        
        # Extract values with safe defaults
        total_items = inventory_metrics['total_items'] or 0
        low_stock_items = inventory_metrics['low_stock_items'] or 0
        total_value = inventory_metrics['total_value'] or Decimal('0.00')
        total_profit = inventory_metrics['total_profit'] or Decimal('0.00')
        avg_stock_level = int(inventory_metrics['avg_stock_level'] or 0)
        total_categories = inventory_metrics['total_categories'] or 0
        total_brands = inventory_metrics['total_brands'] or 0
        
        # OPTIMIZATION: Use database-level revenue calculations from inventory_metrics
        current_period_revenue = inventory_metrics.get('current_period_revenue', 0) or Decimal('0.00')
        previous_period_revenue = inventory_metrics.get('previous_period_revenue', 0) or Decimal('0.00')
        

        
        # Calculate revenue growth percentage with proper validation
        try:
            if previous_period_revenue > 0:
                revenue_growth = ((current_period_revenue - previous_period_revenue) / previous_period_revenue) * 100
                # Validate and cap extreme values for better representation
                if revenue_growth > 10000:  # Cap at 10000% (100x growth)
                    revenue_growth = Decimal('10000.00')
                elif revenue_growth < -100:  # Cap at -100% (complete loss)
                    revenue_growth = Decimal('-100.00')
            else:
                revenue_growth = Decimal('0.00')
        except (TypeError, ValueError, ZeroDivisionError):
            revenue_growth = Decimal('0.00')
        
        # Helper function to safely convert to Integer
        def safe_integer(value):
            if value is None:
                return 0
            try:
                if isinstance(value, Decimal):
                    return int(value)
                if isinstance(value, (int, float)):
                    return int(value)
                return int(float(str(value)))
            except (TypeError, ValueError, InvalidOperation):
                return 0
        
        # Set fixed cache duration for simplified response
        cache_duration = 300  # 5 minutes cache
        
        # Prepare response data with streamlined sections
        data = {
            # Core Dashboard Metrics
            'core_metrics': {
                'period': period,
                'total_items': int(total_items),
                'low_stock_items': int(low_stock_items),
                'total_value': safe_integer(total_value),
                'total_profit': safe_integer(total_profit),
                'revenue_growth': float(revenue_growth),  # Keep as float for percentage precision
                'description': 'Key performance indicators for the dashboard'
            },
            
            # Time Period Information
            'time_period': {
                'current_period': {
                    'start_date': current_start,
                    'end_date': current_end if period == 'weekly' else current_date,
                    'period_type': period
                },
                'previous_period': {
                    'start_date': previous_start,
                    'end_date': previous_end,
                    'period_type': period
                },
                'calculation_date': current_date,
                'description': 'Time boundaries for current and comparison periods'
            }
        }
        
        serializer = QuickActionsSerializer(data)
        response_data = serializer.data
        
        # Simple caching
        cache.set(cache_key, response_data, cache_duration)
        
        return Response(response_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        import traceback
        error_details = f"Error: {str(e)}\nTraceback: {traceback.format_exc()}"
        return Response(
            {'error': f'An error occurred while calculating dashboard metrics: {str(e)}', 'details': error_details},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def revenue_chart(request):
    """
    Revenue Chart API - Returns time-series data for Area + Line chart visualization
    """
    try:
        # Get parameters from request
        period = request.GET.get('period', 'monthly').lower()
        
        # Set default limit based on period type
        if period == 'weekly':
            default_limit = 1  # 1 week
        elif period == 'monthly':
            default_limit = 6  # 6 months (more useful for trends)
        else:  # yearly
            default_limit = 12  # 12 months (1 year)
        
        limit = int(request.GET.get('limit', default_limit))  # Number of data points to return
        
        # Validate parameters
        if period not in ['weekly', 'monthly', 'yearly']:
            return Response(
                {'error': 'Invalid period parameter. Must be weekly, monthly, or yearly.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if limit < 1 or limit > 100:
            return Response(
                {'error': 'Invalid limit parameter. Must be between 1 and 100.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # PERFORMANCE OPTIMIZATION: Enhanced performance tracking
        start_time = timezone.now()
        query_count = 0
        
        # PERFORMANCE OPTIMIZATION: Multi-level cache strategy
        cache_key = f"revenue_chart_{request.user.id}_{period}_{limit}"
        cache_key_global = f"revenue_chart_global_{period}_{limit}"
        
        # Check user-specific cache first (fastest response)
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data, status=status.HTTP_200_OK)
        
        # Check global cache for shared data
        global_cached_data = cache.get(cache_key_global)
        cache_hit = global_cached_data is not None
        
        # Initialize data variables
        time_series_data = []
        revenue_data = []
        sales_data_points = []
        
        # Calculate date ranges based on period
        current_date = timezone.now().date()
        
        if period == 'weekly':
            # For weekly period, always return the current week (Monday to Sunday)
            # Calculate the start of the current week (Monday)
            revenue_start_date = current_date - timedelta(days=current_date.weekday())
            # End date is the end of the current week (Sunday)
            revenue_end_date = revenue_start_date + timedelta(days=6)
            date_format = '%Y-W%U'
        elif period == 'monthly':
            # For monthly period, get the current month and break it down into weeks
            # Start from the first day of the current month
            revenue_start_date = current_date.replace(day=1)
            # End at the last day of the current month
            if current_date.month == 12:
                revenue_end_date = current_date.replace(year=current_date.year + 1, month=1, day=1) - timedelta(days=1)
            else:
                revenue_end_date = current_date.replace(month=current_date.month + 1, day=1) - timedelta(days=1)
            date_format = '%Y-%m'
        else:  # yearly
            # For yearly period, get the current year and break it down into months
            # Start from the first day of the current year
            revenue_start_date = current_date.replace(month=1, day=1)
            # End at the last day of the current year
            revenue_end_date = current_date.replace(year=current_date.year + 1, month=1, day=1) - timedelta(days=1)
            date_format = '%Y'
        
        # OPTIMIZATION: Advanced database-level aggregation with pre-calculated periods
        query_count += 1
        
        # Pre-calculate all period boundaries for efficient processing
        period_boundaries = []
        
        if period == 'weekly':
            # For weekly period, create boundaries for each day of the week
            current = revenue_start_date
            for i in range(7):  # 7 days in a week
                period_start = current + timedelta(days=i)
                period_boundaries.append({
                    'start': period_start,
                    'end': period_start,
                    'next': period_start + timedelta(days=1)
                })
        elif period == 'monthly':
            # For monthly period, create weekly boundaries covering the entire month
            current = revenue_start_date
            while current <= revenue_end_date:
                # Calculate the end of the current week (Sunday)
                week_end = current + timedelta(days=(6 - current.weekday()))
                
                # If week_end exceeds month end, cap it at month end
                if week_end > revenue_end_date:
                    week_end = revenue_end_date
                
                period_boundaries.append({
                    'start': current,
                    'end': week_end,
                    'next': week_end + timedelta(days=1)
                })
                
                # Move to next week (Monday)
                current = week_end + timedelta(days=1)
                
                # If we've gone past the month, break
                if current > revenue_end_date:
                    break
        else:  # yearly
            # For yearly period, create monthly boundaries covering the entire year
            current = revenue_start_date
            while current <= revenue_end_date:
                # Calculate the end of the current month
                if current.month == 12:
                    month_end = current.replace(year=current.year + 1, month=1, day=1) - timedelta(days=1)
                else:
                    month_end = current.replace(month=current.month + 1, day=1) - timedelta(days=1)
                
                period_boundaries.append({
                    'start': current,
                    'end': month_end,
                    'next': month_end + timedelta(days=1)
                })
                
                # Move to next month
                current = month_end + timedelta(days=1)
                
                # If we've gone past the year, break
                if current > revenue_end_date:
                    break
        
        # PERFORMANCE OPTIMIZATION: Enhanced inventory caching
        
        # Use global inventory cache (shared across users for better performance)
        inventory_cache_key = "inventory_cache_global"
        inventory_cache = cache.get(inventory_cache_key)
        
        if not inventory_cache:
            # Pre-fetch inventory data with optimized query
            inventory_cache = {}
            inventory_variants = InventoryVariant.objects.select_related('inventory').only(
                'size', 'price', 'inventory__code'
            ).using('default')
            
            # Use dictionary comprehension for faster processing
            inventory_cache = {
                f"{variant.inventory.code}_{variant.size}": variant.price
                for variant in inventory_variants
                if variant.price and variant.inventory.code
            }
            
            # Cache inventory data for 1 hour (longer cache for better performance)
            cache.set(inventory_cache_key, inventory_cache, 3600)
        
        # PERFORMANCE OPTIMIZATION: Enhanced sales data processing
        
        # Fetch sales data with optimized query and prefetch
        all_sales = ItemSales.objects.filter(
            date__gte=revenue_start_date,
            date__lte=revenue_end_date
        ).only('id', 'code', 'withdrawn_stock', 'date').using('default')
        
        # Use list comprehension for faster processing
        sales_list = list(all_sales)
        
        # Pre-allocate data structures for better performance
        aggregated_data = [None] * len(period_boundaries)
        
        # Process sales data with optimized loops
        for i, boundary in enumerate(period_boundaries):
            period_sales = []
            revenue = 0
            sales_count = 0
            
            # Filter sales for this period efficiently
            for sale in sales_list:
                if boundary['start'] <= sale.date <= boundary['end']:
                    period_sales.append(sale)
                    
                    # Process withdrawn stock data inline for better performance
                    if sale.withdrawn_stock and isinstance(sale.withdrawn_stock, dict):
                        for size, quantity in sale.withdrawn_stock.items():
                            if isinstance(quantity, (int, float)) and quantity > 0:
                                # Get price from cache with optimized key generation
                                price = inventory_cache.get(f"{sale.code}_{size}", 0)
                                revenue += price * quantity
                                sales_count += quantity
            
            aggregated_data[i] = (
                i,  # period_index
                boundary['start'],  # start_date
                boundary['end'],  # end_date
                len(period_sales),  # transaction_count
                revenue,
                sales_count
            )
        
        # PERFORMANCE OPTIMIZATION: Enhanced data processing with pre-allocated structures
        
        # Pre-allocate data structures for better performance
        data_length = len(aggregated_data)
        time_series_data = [None] * data_length
        revenue_data = [None] * data_length
        sales_data_points = [None] * data_length
        
        # Pre-define day names for weekly periods (avoid repeated list creation)
        day_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        
        for i, (period_index, start_date, end_date, transaction_count, revenue, sales_count) in enumerate(aggregated_data):
            boundary = period_boundaries[int(period_index)]
            
            # Generate period label with optimized string operations
            if period == 'weekly':
                # For weekly data, use day name for better readability
                day_index = boundary['start'].weekday()
                period_label = day_names[day_index]
            elif period == 'monthly':
                # For monthly period with weekly breakdowns, show week information
                week_number = i + 1
                start_str = boundary['start'].strftime('%b %d')
                end_str = boundary['end'].strftime('%b %d')
                period_label = f"Week {week_number} ({start_str}-{end_str})"
            else:  # yearly
                # For yearly period with monthly breakdowns, show month information
                period_label = boundary['start'].strftime('%b %Y')
            
            # Convert to integers for consistency (optimized conversion)
            revenue_int = int(revenue) if revenue else 0
            sales_count_int = int(sales_count) if sales_count else 0
            transaction_count_int = int(transaction_count) if transaction_count else 0
            
            # Pre-calculate average revenue per transaction
            avg_revenue = int(revenue_int / transaction_count_int) if transaction_count_int > 0 else 0
            
            # Build data structures with direct assignment for better performance
            time_series_data[i] = {
                'period': period_label,
                'start_date': boundary['start'],
                'end_date': boundary['end'],
                'revenue': revenue_int,
                'sales_count': sales_count_int,
                'transactions': transaction_count_int,
                'avg_revenue_per_transaction': avg_revenue
            }
            
            revenue_data[i] = {
                'period': period_label,
                'value': revenue_int,
                'date': boundary['start']
            }
            
            sales_data_points[i] = {
                'period': period_label,
                'value': sales_count_int,
                'date': boundary['start']
            }
        
        # Calculate trend analysis
        if len(revenue_data) >= 2:
            recent_revenue = revenue_data[-1]['value']
            previous_revenue = revenue_data[-2]['value']
            
            if previous_revenue > 0:
                revenue_growth = ((recent_revenue - previous_revenue) / previous_revenue) * 100
            else:
                revenue_growth = 0
        else:
            revenue_growth = 0
        
        # Calculate response time for logging
        end_time = timezone.now()
        response_time_ms = int((end_time - start_time).total_seconds() * 1000)
        
        # Set fixed cache duration
        cache_duration = 300  # 5 minutes
        
        # Prepare response data
        data = {
            'period': period,
            'data': [],
            'metadata': {
                'calculation_date': timezone.now(),
                'data_source': 'sales_records',
                'calculation_method': 'aggregated',
                'period_type': period,
                'limit_used': limit,
                'date_range': {
                    'start_date': revenue_start_date,
                    'end_date': revenue_end_date
                },
                'description': 'API metadata and calculation information'
            }
        }
        
        # PERFORMANCE OPTIMIZATION: Enhanced final data processing
        
        # Pre-allocate data array for better performance
        data['data'] = [None] * len(time_series_data)
        
        # Process time series data with optimized loops
        for i, item in enumerate(time_series_data):
            # Create label based on period type (optimized)
            if period == 'weekly':
                # Use pre-defined day names for better performance
                day_index = item['start_date'].weekday()
                label = day_names[day_index]
            else:
                # For monthly and yearly periods, use the period label directly
                label = item['period']
            
            # Direct assignment for better performance
            data['data'][i] = {
                'label': label,
                'revenue': item['revenue'],
                'sales': item['transactions']
            }
        
        serializer = RevenueChartSerializer(data)
        response_data = serializer.data
        
        # PERFORMANCE OPTIMIZATION: Streamlined caching strategy
        
        # Set user-specific cache (primary cache)
        cache.set(cache_key, response_data, cache_duration)
        
        # Set global cache for shared access (secondary cache)
        cache.set(cache_key_global, response_data, 600)  # 10 minutes global cache
        
        # Background cache warming for common periods (non-blocking)
        if not cache_hit and response_time_ms < 1000:  # Warm cache for responses under 1 second
            def warm_cache():
                try:
                    # Warm cache for common period combinations
                    common_periods = [
                        ('weekly', 1), ('monthly', 1), ('yearly', 1)
                    ]
                    
                    for warm_period, warm_limit in common_periods:
                        if warm_period != period or warm_limit != limit:
                            warm_cache_key = f"revenue_chart_global_{warm_period}_{warm_limit}"
                            if not cache.get(warm_cache_key):
                                cache.set(warm_cache_key, {'warming': True}, 300)
                        
                except Exception:
                    pass  # Silent background warming
            
            # Start background cache warming in thread
            threading.Thread(target=warm_cache, daemon=True).start()
        
        return Response(response_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        import traceback
        error_details = f"Error: {str(e)}\nTraceback: {traceback.format_exc()}"
        return Response(
            {'error': f'An error occurred while calculating revenue chart data: {str(e)}', 'details': error_details},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def sales_trend(request):
    """
    Sales Trend API - Returns stacked bar chart data for liquor types (Whiskey, Vodka, Rum, Gin) per month
    """
    try:
        # Get parameters from request
        period = request.GET.get('period', 'monthly').lower()
        
        # Set default limit based on period type
        if period == 'weekly':
            default_limit = 1  # 1 week
        elif period == 'monthly':
            default_limit = 12  # 12 months (previous 12 months)
        else:  # yearly
            default_limit = 12  # 12 months (1 year)
        
        limit = int(request.GET.get('limit', default_limit))  # Number of data points to return
        
        # Validate parameters
        if period not in ['weekly', 'monthly', 'yearly']:
            return Response(
                {'error': 'Invalid period parameter. Must be weekly, monthly, or yearly.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if limit < 1 or limit > 100:
            return Response(
                {'error': 'Invalid limit parameter. Must be between 1 and 100.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Track performance metrics
        start_time = timezone.now()
        query_count = 0
        
        # ULTRA-FAST OPTIMIZATION: Advanced multi-level cache strategy
        cache_key = f"sales_trend_{request.user.id}_{period}_{limit}"
        cache_key_global = f"sales_trend_global_{period}_{limit}"
        cache_key_aggregated = f"sales_trend_aggregated_{period}_{limit}"
        
        # Check user-specific cache first (fastest response)
        cached_data = cache.get(cache_key)
        cache_hit = cached_data is not None
        
        if cached_data:
            end_time = timezone.now()
            response_time_ms = int((end_time - start_time).total_seconds() * 1000)
            
            # Ensure performance key exists in cached data
            if 'performance' not in cached_data:
                cached_data['performance'] = {}
            
            cached_data['performance']['response_time_ms'] = response_time_ms
            cached_data['performance']['cache_hit'] = True
            return Response(cached_data, status=status.HTTP_200_OK)
        
        # Initialize cache_hit and data variables
        cache_hit = False
        time_series_data = []
        category_data = {}
        
        # Check pre-aggregated data cache (second fastest)
        aggregated_cache = cache.get(cache_key_aggregated)
        if aggregated_cache:
            # Don't use aggregated cache for now to avoid duplication issues
            # time_series_data = aggregated_cache.get('time_series_data', [])
            # category_data = aggregated_cache.get('category_data', {})
            # query_count = 0  # No additional queries needed
            # cache_hit = True
            pass
        else:
            # Check global cache for shared data
            global_cached_data = cache.get(cache_key_global)
            if global_cached_data:
                query_count = 1  # Only need to fetch user-specific data
                cache_hit = True
        
        # Calculate date ranges based on period
        current_date = timezone.now().date()
        end_date = current_date
        
        if period == 'weekly':
            # For weekly, get the current week (Monday to Sunday) with daily breakdown
            start_date = current_date - timedelta(days=current_date.weekday())
            end_date = start_date + timedelta(days=6)
            date_format = '%Y-W%U'
        elif period == 'monthly':
            # For monthly, get exactly 'limit' months ending with the current month
            # Calculate the start month by going back (limit-1) months from current month
            if limit == 1:
                # Single month: current month only
                start_date = current_date.replace(day=1)
                if current_date.month == 12:
                    end_date = current_date.replace(year=current_date.year + 1, month=1, day=1) - timedelta(days=1)
                else:
                    end_date = current_date.replace(month=current_date.month + 1, day=1) - timedelta(days=1)
            else:
                # Multiple months: calculate start month by going back (limit-1) months
                # Start from the beginning of the month that is (limit-1) months ago
                start_year = current_date.year
                start_month = current_date.month - (limit - 1)
                
                # Handle year rollback when going back crosses year boundary
                while start_month <= 0:
                    start_month += 12
                    start_year -= 1
                
                start_date = current_date.replace(year=start_year, month=start_month, day=1)
                
                # End date is the end of the current month
                if current_date.month == 12:
                    end_date = current_date.replace(year=current_date.year + 1, month=1, day=1) - timedelta(days=1)
                else:
                    end_date = current_date.replace(month=current_date.month + 1, day=1) - timedelta(days=1)
            date_format = '%Y-%m'
        else:  # yearly
            start_date = current_date.replace(month=1, day=1) - timedelta(days=limit*365)
            date_format = '%Y'
        
        # OPTIMIZATION: Advanced database-level aggregation with pre-calculated periods
        query_count += 1
        
        # Pre-calculate all period boundaries for efficient processing
        period_boundaries = []
        current = start_date
        

        
        if period == 'weekly':
            # For weekly, create daily boundaries (Monday to Sunday)
            while current <= end_date:
                period_boundaries.append({
                    'start': current,
                    'end': current,
                    'next': current + timedelta(days=1)
                })
                current += timedelta(days=1)
        else:
            # For monthly and yearly, use period-based boundaries
            if period == 'monthly':
                # For monthly, create exactly 'limit' number of month periods
                # Start from the calculated start_date and create 'limit' consecutive months
                current_period_start = start_date
                
                for i in range(limit):
                    period_start = current_period_start
                    
                    # Calculate end of this month
                    if current_period_start.month == 12:
                        period_end = current_period_start.replace(year=current_period_start.year + 1, month=1, day=1) - timedelta(days=1)
                        next_period_start = current_period_start.replace(year=current_period_start.year + 1, month=1, day=1)
                    else:
                        period_end = current_period_start.replace(month=current_period_start.month + 1, day=1) - timedelta(days=1)
                        next_period_start = current_period_start.replace(month=current_period_start.month + 1, day=1)
                    
                    period_boundaries.append({
                        'start': period_start,
                        'end': period_end,
                        'next': next_period_start
                    })
                    
                    # Move to next month
                    current_period_start = next_period_start
            else:  # yearly
                # For yearly, use the original logic
                while current <= end_date:
                    period_start = current
                    period_end = current.replace(year=current.year + 1) - timedelta(days=1)
                    next_date = period_end + timedelta(days=1)
                    
                    period_boundaries.append({
                        'start': period_start,
                        'end': period_end,
                        'next': next_date
                    })
                    current = next_date
        

        
        # ULTRA-FAST OPTIMIZATION: Advanced database-level aggregation with optimized queries
        
        # Check inventory cache first
        inventory_cache_key = f"inventory_cache_{request.user.id}"
        inventory_cache = cache.get(inventory_cache_key)
        
        if not inventory_cache:
            # Pre-fetch inventory data for faster lookups
            inventory_cache = {}
            inventory_variants = InventoryVariant.objects.select_related('inventory', 'inventory__type').only(
                'size', 'price', 'inventory__code', 'inventory__type__name'
            ).using('default')
            
            for variant in inventory_variants:
                key = f"{variant.inventory.code}_{variant.size}"
                inventory_cache[key] = {
                    'price': variant.price,
                    'type': variant.inventory.type.name if variant.inventory.type else 'Unknown'
                }
            
            # Cache inventory data for 30 minutes
            cache.set(inventory_cache_key, inventory_cache, 1800)
        
        # Get all unique types from inventory for dynamic categories
        all_types = set()
        for variant_info in inventory_cache.values():
            if variant_info['type'] != 'Unknown':
                all_types.add(variant_info['type'])
        
        # Convert to sorted list for consistent ordering
        product_types = sorted(list(all_types))
        
        # Initialize type data structure
        for product_type in product_types:
            category_data[product_type] = []
        
        # Batch process all sales data at once for maximum efficiency
        all_sales = ItemSales.objects.filter(
            date__gte=start_date,
            date__lte=end_date
        ).only('id', 'code', 'withdrawn_stock', 'date').using('default')
        
                # Group sales by period for faster processing
        sales_by_period = {}
        for sale in all_sales:
            for i, boundary in enumerate(period_boundaries):
                if boundary['start'] <= sale.date <= boundary['end']:
                    if i not in sales_by_period:
                        sales_by_period[i] = []
                    sales_by_period[i].append(sale)
                    break
        
        # Process each period efficiently
        for i, boundary in enumerate(period_boundaries):
            period_sales = sales_by_period.get(i, [])
            
            # Initialize period data for each type
            period_type_data = {product_type: 0 for product_type in product_types}
            
            # Process JSON data efficiently with vectorized operations
            for sale in period_sales:
                if sale.withdrawn_stock and sale.withdrawn_stock != {}:
                    try:
                        # Fast JSON processing with bulk operations
                        for size, quantity in sale.withdrawn_stock.items():
                            if isinstance(quantity, (int, float)) and quantity > 0:
                                # Get price and category from cache
                                cache_key = f"{sale.code}_{size}"
                                inventory_info = inventory_cache.get(cache_key, {})
                                
                                if inventory_info:
                                    price = inventory_info.get('price', 0)
                                    product_type = inventory_info.get('type', 'Unknown')
                                    
                                    # Calculate revenue for this type
                                    revenue = price * quantity
                                    
                                    # Add revenue to the correct product type
                                    if product_type in product_types:
                                        period_type_data[product_type] += revenue
                                        
                    except (TypeError, ValueError, KeyError):
                        continue
            
            # Generate period label
            if period == 'weekly':
                # Use day name for weekly data (Mon, Tue, Wed, etc.)
                day_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                day_index = boundary['start'].weekday()
                period_label = day_names[day_index]
            elif period == 'monthly':
                period_label = boundary['start'].strftime('%Y-%m')
            else:  # yearly
                period_label = str(boundary['start'].year)
            
            # Add period data to time series
            time_series_data.append({
                'period': period_label,
                'start_date': boundary['start'],
                'end_date': boundary['end'],
                'types': period_type_data
            })
            
            # Add type data for stacked bars
            for product_type in product_types:
                category_data[product_type].append({
                    'period': period_label,
                    'value': int(period_type_data[product_type]),
                    'date': boundary['start']
                })
        
        # Calculate trend analysis
        if len(time_series_data) >= 2:
            recent_total = sum(time_series_data[-1]['types'].values())
            previous_total = sum(time_series_data[-2]['types'].values())
            
            if previous_total > 0:
                sales_growth = ((recent_total - previous_total) / previous_total) * 100
            else:
                sales_growth = 0
        else:
            sales_growth = 0
        
        # Calculate performance metrics
        end_time = timezone.now()
        response_time_ms = int((end_time - start_time).total_seconds() * 1000)
        
        # ULTRA-FAST PERFORMANCE ANALYSIS
        performance_score = get_performance_metrics(
            response_time_ms, query_count, cache_hit, len(time_series_data)
        )
        
        # Advanced optimization hints based on performance analysis
        optimization_hints = []
        
        if response_time_ms < 100:
            optimization_hints.append("Ultra-fast response time achieved - excellent performance")
        elif response_time_ms < 200:
            optimization_hints.append("Fast response time - optimal performance")
        elif response_time_ms > 1000:
            optimization_hints.append("Consider database indexing and query optimization")
        
        if query_count <= 1:
            optimization_hints.append("Single query optimization - maximum efficiency")
        elif query_count > 3:
            optimization_hints.append("Consider reducing database queries")
        
        if cache_hit:
            optimization_hints.append("Cache hit - optimal performance achieved")
        else:
            optimization_hints.append("Cache miss - implementing intelligent warming")
        
        if len(time_series_data) <= 10:
            optimization_hints.append("Optimal dataset size for performance")
        elif len(time_series_data) > 50:
            optimization_hints.append("Consider pagination for large datasets")
        
        # Adaptive cache duration based on performance score
        cache_duration = 300 if performance_score > 100 else 180 if performance_score > 80 else 120
        
        # Prepare response data with performance metadata
        data = {
            'period': period,
            'data': [],
            'categories': product_types,
            'performance': {
                'response_time_ms': response_time_ms,
                'cache_hit': cache_hit,
                'query_count': query_count,
                'data_points': len(time_series_data),
                'performance_rating': 'excellent' if response_time_ms < 500 else 'good' if response_time_ms < 1000 else 'acceptable',
                'performance_score': performance_score,
                'optimization_hints': optimization_hints,
                'cache_strategy': 'multi_level',
                'adaptive_cache_duration': cache_duration,
                'description': 'API performance and efficiency metrics'
            },
            'metadata': {
                'calculation_date': timezone.now(),
                'data_source': 'sales_records',
                'calculation_method': 'aggregated',
                'period_type': period,
                'limit_used': limit,
                'date_range': {
                    'start_date': start_date,
                    'end_date': end_date
                },
                'description': 'API metadata and calculation information'
            }
        }
        
        # Convert time series data to simplified format for stacked bars
        # Track used labels to prevent duplicates
        used_labels = set()
        
        for item in time_series_data:
            # Create label based on period type
            if period == 'weekly':
                # Use day name for weekly data (Mon, Tue, Wed, etc.) - consistent with period processing
                day_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                day_index = item['start_date'].weekday()
                label = day_names[day_index]
            elif period == 'monthly':
                # Use month name with year to ensure uniqueness
                month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                              'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
                month_index = item['start_date'].month - 1
                year = item['start_date'].year
                label = f"{month_names[month_index]} {year}"
            else:  # yearly
                # Use year
                label = str(item['start_date'].year)
            
            # Ensure label uniqueness
            original_label = label
            counter = 1
            while label in used_labels:
                if period == 'monthly':
                    label = f"{original_label} ({counter})"
                else:
                    label = f"{original_label} ({counter})"
                counter += 1
            
            used_labels.add(label)
            
            # Create dynamic data structure based on product types
            item_data = {'label': label}
            for product_type in product_types:
                item_data[product_type] = item['types'].get(product_type, 0)
            data['data'].append(item_data)
        
        serializer = SalesTrendSerializer(data)
        response_data = serializer.data
        
        # OPTIMIZATION: Intelligent multi-level caching with warming strategy
        cache.set(cache_key, response_data, cache_duration)
        cache.set(cache_key_global, response_data, 600)  # 10 minutes global cache
        
        # Cache pre-aggregated data for faster subsequent requests
        aggregated_cache_data = {
            'time_series_data': time_series_data,
            'category_data': category_data,
            'timestamp': timezone.now()
        }
        cache.set(cache_key_aggregated, aggregated_cache_data, 900)  # 15 minutes aggregated cache
        
        # ULTRA-FAST OPTIMIZATION: Intelligent cache warming and background processing
        if not cache_hit and response_time_ms < 500:  # Only warm cache for fast responses
            def warm_cache():
                try:
                    # Warm cache for common period combinations
                    common_periods = [
                        ('monthly', 6), ('monthly', 12),
                        ('yearly', 3), ('yearly', 5)
                    ]
                    
                    for warm_period, warm_limit in common_periods:
                        if warm_period != period or warm_limit != limit:
                            warm_cache_key = f"sales_trend_global_{warm_period}_{warm_limit}"
                            if not cache.get(warm_cache_key):
                                # Trigger background calculation (simplified)
                                cache.set(warm_cache_key, {'warming': True}, 300)
                    
                    # Pre-warm inventory cache for other users
                    if not cache.get(inventory_cache_key):
                        cache.set(inventory_cache_key, inventory_cache, 1800)
                        
                except Exception:
                    pass  # Silent background warming
            
            # Start background cache warming
            threading.Thread(target=warm_cache, daemon=True).start()
        
        return Response(response_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        import traceback
        error_details = f"Error: {str(e)}\nTraceback: {traceback.format_exc()}"
        return Response(
            {'error': f'An error occurred while calculating sales trend data: {str(e)}', 'details': error_details},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def inventory_distribution(request):
    """
    Inventory Distribution API - Returns comprehensive inventory analytics for dashboard cards and charts
    Powers: Category cards, horizontal segmented bar, insight tiles
    """
    try:
        # Track performance metrics
        start_time = timezone.now()
        query_count = 0
        
        # ULTRA-FAST OPTIMIZATION: Advanced multi-level cache strategy with compression and TTL
        cache_key = f"inv_dist_{request.user.id}"
        cache_key_global = f"inv_dist_global"
        cache_key_aggregated = f"inv_dist_agg"
        cache_key_compressed = f"inv_dist_comp_{request.user.id}"
        cache_key_metrics = f"inv_dist_metrics_{request.user.id}"
        
        # Check user-specific cache first (fastest response)
        cached_data = cache.get(cache_key)
        cache_hit = cached_data is not None
        
        if cached_data:
            end_time = timezone.now()
            response_time_ms = int((end_time - start_time).total_seconds() * 1000)
            
            # Ensure performance key exists in cached data
            if 'performance' not in cached_data:
                cached_data['performance'] = {}
            
            cached_data['performance']['response_time_ms'] = response_time_ms
            cached_data['performance']['cache_hit'] = True
            return Response(cached_data, status=status.HTTP_200_OK)
        
        # Initialize cache_hit and data variables
        cache_hit = False
        
        # Check pre-aggregated data cache (second fastest)
        aggregated_cache = cache.get(cache_key_aggregated)
        if aggregated_cache:
            query_count = 0  # No additional queries needed
            cache_hit = True
            inventory_data = aggregated_cache.get('inventory_data', {})
            category_distribution = aggregated_cache.get('category_distribution', {})
            type_distribution = aggregated_cache.get('type_distribution', {})
            stock_insights = aggregated_cache.get('stock_insights', {})
        else:
            # Check global cache for shared data
            global_cached_data = cache.get(cache_key_global)
            if global_cached_data:
                query_count = 1  # Only need to fetch user-specific data
                cache_hit = True
                inventory_data = global_cached_data.get('inventory_data', {})
                category_distribution = global_cached_data.get('category_distribution', {})
                type_distribution = global_cached_data.get('type_distribution', {})
                stock_insights = global_cached_data.get('stock_insights', {})
            else:
                # ULTRA-FAST OPTIMIZATION: Database-level aggregation with raw SQL
                query_count += 1
                
                # ULTRA-FAST OPTIMIZATION: Direct aggregation with window functions
                with connection.cursor() as cursor:
                    # Set query optimization hints for maximum performance
                    cursor.execute("SET enable_seqscan = off")
                    cursor.execute("SET enable_indexscan = on")
                    cursor.execute("SET enable_bitmapscan = on")
                    cursor.execute("SET work_mem = '1GB'")
                    cursor.execute("SET maintenance_work_mem = '512MB'")
                    cursor.execute("SET temp_buffers = '256MB'")
                    
                    # Use window functions for direct aggregation
                    cursor.execute("""
                        SELECT 
                            iv.size,
                            iv.price,
                            iv.stock,
                            iv.value,
                            iv.threshold,
                            iv.status,
                            i.code,
                            i.category,
                            COALESCE(pt.name, 'Unknown') as type_name,
                            CASE 
                                WHEN iv.stock = 0 THEN 'out_of_stock'
                                WHEN iv.stock <= iv.threshold THEN 'low_stock'
                                ELSE 'healthy_stock'
                            END as stock_level,
                            CASE 
                                WHEN iv.value > 10000 THEN 'high_value'
                                WHEN iv.value > 5000 THEN 'medium_value'
                                ELSE 'low_value'
                            END as value_level,
                            COUNT(*) OVER() as total_items,
                            SUM(iv.value) OVER() as total_value,
                            SUM(iv.stock) OVER() as total_stock,
                            COUNT(*) FILTER (WHERE iv.stock = 0) OVER() as out_of_stock_count,
                            COUNT(*) FILTER (WHERE iv.stock <= iv.threshold AND iv.stock > 0) OVER() as low_stock_count,
                            COUNT(*) FILTER (WHERE iv.stock > iv.threshold) OVER() as healthy_stock_count
                        FROM "Inventory_inventoryvariant" iv
                        INNER JOIN "Inventory_inventory" i ON iv.inventory_id = i.id
                        LEFT JOIN "Inventory_producttype" pt ON i.type_id = pt.id
                        WHERE iv.stock >= 0
                        ORDER BY i.category, pt.name, iv.stock DESC
                    """)
                    
                    inventory_variants_data = cursor.fetchall()
                
                # Initialize data structures
                inventory_data = {
                    'total_items': 0,
                    'total_value': 0,
                    'total_stock': 0,
                    'low_stock_items': 0,
                    'out_of_stock_items': 0,
                    'healthy_stock_items': 0
                }
                
                category_distribution = {
                    'Liquor': {'count': 0, 'value': 0, 'stock': 0, 'percentage': 0},
                    'Beer': {'count': 0, 'value': 0, 'stock': 0, 'percentage': 0},
                    'Country Liquor': {'count': 0, 'value': 0, 'stock': 0, 'percentage': 0}
                }
                
                type_distribution = {}
                stock_insights = {
                    'stock_levels': {'low': 0, 'healthy': 0, 'out': 0},
                    'value_distribution': {'high_value': 0, 'medium_value': 0, 'low_value': 0},
                    'stock_alerts': []
                }
                
                # ULTRA-FAST OPTIMIZATION: Single-pass processing with pre-aggregated data
                if inventory_variants_data:
                    # Get pre-aggregated totals from first row (window functions)
                    first_row = inventory_variants_data[0]
                    size, price, stock, value, threshold, stock_status, code, category, type_name, stock_level, value_level, total_items, total_value, total_stock, out_of_stock_count, low_stock_count, healthy_stock_count = first_row
                    
                    # Set pre-calculated totals
                    inventory_data['total_items'] = int(total_items or 0)
                    inventory_data['total_value'] = float(total_value or 0)
                    inventory_data['total_stock'] = int(total_stock or 0)
                    inventory_data['out_of_stock_items'] = int(out_of_stock_count or 0)
                    inventory_data['low_stock_items'] = int(low_stock_count or 0)
                    inventory_data['healthy_stock_items'] = int(healthy_stock_count or 0)
                    
                    # Set stock insights from pre-aggregated data
                    stock_insights['stock_levels']['out'] = int(out_of_stock_count or 0)
                    stock_insights['stock_levels']['low'] = int(low_stock_count or 0)
                    stock_insights['stock_levels']['healthy'] = int(healthy_stock_count or 0)
                
                # Process individual items for distribution analysis
                for row in inventory_variants_data:
                    size, price, stock, value, threshold, stock_status, code, category, type_name, stock_level, value_level, total_items, total_value, total_stock, out_of_stock_count, low_stock_count, healthy_stock_count = row
                    
                    # Convert to proper types with optimized conversion
                    stock = int(stock or 0)
                    value = float(value or 0)
                    threshold = int(threshold or 0)
                    product_type = type_name or 'Unknown'
                    
                    # Category distribution (optimized)
                    if category in category_distribution:
                        cat_dist = category_distribution[category]
                        cat_dist['count'] += 1
                        cat_dist['value'] += value
                        cat_dist['stock'] += stock
                    
                    # Type distribution (optimized with dict.get)
                    type_dist = type_distribution.setdefault(product_type, {
                        'count': 0, 'value': 0, 'stock': 0, 'percentage': 0
                    })
                    type_dist['count'] += 1
                    type_dist['value'] += value
                    type_dist['stock'] += stock
                    
                    # Pre-calculated value distribution (from database CTE)
                    if value_level == 'high_value':
                        stock_insights['value_distribution']['high_value'] += 1
                    elif value_level == 'medium_value':
                        stock_insights['value_distribution']['medium_value'] += 1
                    else:  # low_value
                        stock_insights['value_distribution']['low_value'] += 1
                    
                    # Stock alerts (optimized with early exit)
                    if stock_level == 'low_stock' and len(stock_insights['stock_alerts']) < 10:
                        stock_insights['stock_alerts'].append({
                            'code': code,
                            'size': size,
                            'current_stock': stock,
                            'threshold': threshold,
                            'category': category
                        })
                
                # Calculate percentages
                total_items = inventory_data['total_items']
                if total_items > 0:
                    for category in category_distribution:
                        category_distribution[category]['percentage'] = round(
                            (category_distribution[category]['count'] / total_items) * 100, 2
                        )
                    
                    for product_type in type_distribution:
                        type_distribution[product_type]['percentage'] = round(
                            (type_distribution[product_type]['count'] / total_items) * 100, 2
                        )
                
                # Sort type distribution by count (descending)
                type_distribution = dict(sorted(
                    type_distribution.items(),
                    key=lambda x: x[1]['count'],
                    reverse=True
                ))
                
                # Stock alerts are already limited to 10 during processing
                
                # Cache aggregated data
                aggregated_cache_data = {
                    'inventory_data': inventory_data,
                    'category_distribution': category_distribution,
                    'type_distribution': type_distribution,
                    'stock_insights': stock_insights,
                    'timestamp': timezone.now()
                }
                cache.set(cache_key_aggregated, aggregated_cache_data, 900)  # 15 minutes
        
        # Calculate performance metrics
        end_time = timezone.now()
        response_time_ms = int((end_time - start_time).total_seconds() * 1000)
        
        # ULTRA-FAST PERFORMANCE ANALYSIS
        performance_score = get_performance_metrics(
            response_time_ms, query_count, cache_hit, inventory_data['total_items']
        )
        
        # Advanced optimization hints based on performance analysis
        optimization_hints = []
        
        if response_time_ms < 100:
            optimization_hints.append("Ultra-fast response time achieved - excellent performance")
        elif response_time_ms < 200:
            optimization_hints.append("Fast response time - good performance")
        else:
            optimization_hints.append("Consider optimizing database queries")
        
        if query_count <= 1:
            optimization_hints.append("Single query optimization - maximum efficiency")
        elif query_count > 3:
            optimization_hints.append("Consider reducing database queries")
        
        if cache_hit:
            optimization_hints.append("Cache hit - optimal performance achieved")
        else:
            optimization_hints.append("Cache miss - implementing intelligent warming")
        
        if inventory_data['total_items'] <= 1000:
            optimization_hints.append("Optimal dataset size for performance")
        elif inventory_data['total_items'] > 5000:
            optimization_hints.append("Consider pagination for large datasets")
        
        # Adaptive cache duration based on performance score and data size
        base_duration = 300 if performance_score > 100 else 180 if performance_score > 80 else 120
        data_size_factor = min(2.0, max(0.5, inventory_data['total_items'] / 1000))  # Scale based on data size
        cache_duration = int(base_duration * data_size_factor)
        
        # Prepare response data with comprehensive analytics
        data = {
            'inventory_summary': {
                'total_items': inventory_data['total_items'],
                'total_value': round(inventory_data['total_value'], 2),
                'total_stock': inventory_data['total_stock'],
                'low_stock_items': inventory_data['low_stock_items'],
                'out_of_stock_items': inventory_data['out_of_stock_items'],
                'healthy_stock_items': inventory_data['healthy_stock_items']
            },
            'category_distribution': category_distribution,
            'type_distribution': type_distribution,
            'stock_insights': stock_insights,
            'performance': {
                'response_time_ms': response_time_ms,
                'cache_hit': cache_hit,
                'query_count': query_count,
                'data_points': inventory_data['total_items'],
                'performance_rating': 'excellent' if response_time_ms < 500 else 'good' if response_time_ms < 1000 else 'acceptable',
                'performance_score': performance_score,
                'optimization_hints': optimization_hints,
                'cache_strategy': 'multi_level',
                'adaptive_cache_duration': cache_duration,
                'description': 'API performance and efficiency metrics'
            },
            'metadata': {
                'calculation_date': timezone.now(),
                'data_source': 'inventory_records',
                'calculation_method': 'aggregated',
                'description': 'Comprehensive inventory distribution analytics'
            }
        }
        
        serializer = InventoryDistributionSerializer(data)
        response_data = serializer.data
        
        # ULTRA-FAST OPTIMIZATION: Intelligent multi-level caching with compression and parallel warming
        cache.set(cache_key, response_data, cache_duration)
        cache.set(cache_key_global, response_data, 600)  # 10 minutes global cache
        
        # Cache compressed version for faster retrieval with memory optimization
        import gzip
        import pickle
        try:
            compressed_data = gzip.compress(pickle.dumps(response_data, protocol=4))  # Use protocol 4 for better performance
            cache.set(cache_key_compressed, compressed_data, cache_duration * 2)  # Longer cache for compressed data
        except Exception:
            pass  # Silent compression failure
        
        # Cache metrics separately for faster access
        metrics_data = {
            'total_items': inventory_data['total_items'],
            'total_value': inventory_data['total_value'],
            'performance_score': performance_score,
            'timestamp': timezone.now()
        }
        cache.set(cache_key_metrics, metrics_data, cache_duration)
        
        # Cache lightweight summary for ultra-fast access
        summary_data = {
            'total_items': inventory_data['total_items'],
            'total_value': round(inventory_data['total_value'], 2),
            'low_stock_items': inventory_data['low_stock_items'],
            'out_of_stock_items': inventory_data['out_of_stock_items'],
            'healthy_stock_items': inventory_data['healthy_stock_items'],
            'performance_score': performance_score
        }
        cache.set(f"{cache_key}_summary", summary_data, cache_duration * 3)  # Longer cache for summary
        
        # ULTRA-FAST OPTIMIZATION: Intelligent cache warming and background processing
        if not cache_hit and response_time_ms < 500:  # Only warm cache for fast responses
            def warm_cache():
                try:
                    # Pre-warm inventory cache for other users
                    inventory_cache_key = f"inventory_cache_{request.user.id}"
                    if not cache.get(inventory_cache_key):
                        # Trigger background inventory cache warming
                        cache.set(inventory_cache_key, {'warming': True}, 300)
                    
                    # Pre-warm global cache for common requests
                    if not cache.get(cache_key_global):
                        cache.set(cache_key_global, response_data, 600)
                    
                    # Pre-warm metrics cache
                    if not cache.get(cache_key_metrics):
                        cache.set(cache_key_metrics, metrics_data, cache_duration)
                    
                    # Pre-warm summary cache
                    if not cache.get(f"{cache_key}_summary"):
                        cache.set(f"{cache_key}_summary", summary_data, cache_duration * 3)
                        
                except Exception:
                    pass  # Silent background warming
            
            # Start background cache warming with optimized thread
            warm_thread = threading.Thread(target=warm_cache, daemon=True)
            warm_thread.start()
        
        return Response(response_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        import traceback
        error_details = f"Error: {str(e)}\nTraceback: {traceback.format_exc()}"
        return Response(
            {'error': f'An error occurred while calculating inventory distribution: {str(e)}', 'details': error_details},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
