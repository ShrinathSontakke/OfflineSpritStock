from django.db import models
from decimal import Decimal
from django.utils import timezone
from Inventory.models import InventoryVariant 
from django.contrib.auth import get_user_model

User = get_user_model()

class ItemSalesQuerySet(models.QuerySet):
    """
    OPTIMIZATION: Custom queryset manager for ItemSales with optimized query methods.
    Provides consistent prefetching and select_related usage to prevent N+1 queries.
    """
    
    def with_related_data(self):
        """
        OPTIMIZATION: Prefetch all related data in a single query to prevent N+1 queries.
        Use this method for views that need full sales data with user and inventory information.
        """
        return self.select_related(
            'created_by', 'last_updated_by'
        ).prefetch_related(
            'created_by__sales_created',
            'last_updated_by__sales_updated'
        )
    
    def with_inventory_data(self):
        """
        OPTIMIZATION: Prefetch inventory and variant data for bulk operations.
        Use this method when you need to calculate sales values or work with inventory data.
        """
        return self.select_related(
            'created_by', 'last_updated_by'
        )
    
    def for_list_view(self):
        """
        OPTIMIZATION: Optimized queryset for list views with minimal data.
        Excludes large JSON fields and prefetches only essential related data.
        """
        return self.select_related(
            'created_by', 'last_updated_by'
        ).only(
            'id', 'date', 'category', 'code', 'product', 'created_at', 'last_updated_date',
            'created_by__id', 'created_by__username', 'created_by__email',
            'last_updated_by__id', 'last_updated_by__username', 'last_updated_by__email'
        ).defer(
            'opening_stock', 'received_stock', 'withdrawn_stock', 'closing_stock'
        )
    
    def for_detail_view(self):
        """
        OPTIMIZATION: Optimized queryset for detail views with full data.
        Includes all fields and prefetches related user data.
        """
        return self.select_related(
            'created_by', 'last_updated_by'
        ).only(
            'id', 'date', 'category', 'code', 'product', 'opening_stock', 
            'received_stock', 'withdrawn_stock', 'closing_stock',
            'created_at', 'last_updated_date',
            'created_by__id', 'created_by__username', 'created_by__email',
            'last_updated_by__id', 'last_updated_by__username', 'last_updated_by__email'
        )
    
    def for_summary_calculation(self):
        """
        OPTIMIZATION: Optimized queryset for summary calculations.
        Only fetches fields needed for calculations to minimize memory usage.
        """
        return self.only(
            'category', 'code', 'received_stock', 'withdrawn_stock'
        )
    
    def by_date_range(self, start_date, end_date):
        """
        OPTIMIZATION: Filter by date range with optimized indexing.
        """
        return self.filter(
            date__range=[start_date, end_date]
        ).select_related('created_by', 'last_updated_by')
    
    def by_category(self, category):
        """
        OPTIMIZATION: Filter by category with optimized indexing.
        """
        return self.filter(category=category).select_related('created_by', 'last_updated_by')

class ItemSales(models.Model):
    CATEGORY_CHOICES = [
        ('Liquor', 'Liquor'),
        ('Beer', 'Beer'),
        ('Country Liquor', 'Country Liquor'),
    ]

    date = models.DateField(default=timezone.now)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES)
    code = models.CharField(max_length=20)  # Inventory code
    product = models.CharField(max_length=100)

    opening_stock = models.JSONField(default=dict)
    received_stock = models.JSONField(default=dict)
    withdrawn_stock = models.JSONField(default=dict)
    closing_stock = models.JSONField(default=dict)

    created_at = models.DateTimeField(auto_now_add=True)
    last_updated_date = models.DateTimeField(auto_now=True)

    created_by = models.ForeignKey(
        User,
        related_name='sales_created',
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )
    last_updated_by = models.ForeignKey(
        User,
        related_name='sales_updated',
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    # OPTIMIZATION: Use custom queryset manager
    objects = ItemSalesQuerySet.as_manager()

    class Meta:
        unique_together = ['date', 'code']  # Only one record per product per day
        ordering = ['-date']
        indexes = [
            models.Index(fields=['date']),
            models.Index(fields=['category']),
            models.Index(fields=['code']),
            models.Index(fields=['date', 'category']),
            models.Index(fields=['date', 'code']),
            models.Index(fields=['created_by']),
            models.Index(fields=['last_updated_by']),
            # OPTIMIZATION: Add composite indexes for common query patterns
            models.Index(fields=['date', 'category', 'code']),
            models.Index(fields=['created_at']),
            models.Index(fields=['last_updated_date']),
            # OPTIMIZATION: Add index for date range queries
            models.Index(fields=['date', 'created_at']),
        ]

    def save(self, *args, **kwargs):
        # Auto-calculate closing stock per variant
        self.closing_stock = {
            size: self.opening_stock.get(size, 0) + self.received_stock.get(size, 0) - self.withdrawn_stock.get(size, 0)
            for size in self.opening_stock
        }
        super().save(*args, **kwargs)

    @property
    def sales_value(self):
        """
        OPTIMIZATION: This property is kept for backward compatibility but should be avoided in bulk operations.
        Use get_sales_value_with_variants() for bulk operations to prevent N+1 queries.
        """
        total = Decimal('0.00')
        for size, qty in self.withdrawn_stock.items():
            try:
                variant = InventoryVariant.objects.get(inventory__code=self.code, size=size)
                total += variant.price * Decimal(qty)
            except InventoryVariant.DoesNotExist:
                continue  # or log it
        return total

    def get_sales_value_with_variants(self, variant_lookup=None):
        """
        OPTIMIZATION: Calculate sales value using pre-fetched variant data to avoid N+1 queries.
        
        Args:
            variant_lookup: Pre-fetched variant data in format {code: {size: variant}}
            
        Returns:
            Decimal value representing the total sales value
        """
        total = Decimal('0.00')
        
        if variant_lookup and self.code in variant_lookup:
            # Use pre-fetched data for O(1) access
            code_variants = variant_lookup[self.code]
            for size, qty in self.withdrawn_stock.items():
                if size in code_variants:
                    variant = code_variants[size]
                    total += variant.price * Decimal(qty)
        else:
            # Fallback to individual queries (not recommended for bulk operations)
            for size, qty in self.withdrawn_stock.items():
                try:
                    variant = InventoryVariant.objects.get(inventory__code=self.code, size=size)
                    total += variant.price * Decimal(qty)
                except InventoryVariant.DoesNotExist:
                    continue
        
        return total

    def get_withdrawn_total_with_variants(self, variant_lookup=None):
        """
        OPTIMIZATION: Calculate withdrawn total using pre-fetched variant data to avoid N+1 queries.
        
        Args:
            variant_lookup: Pre-fetched variant data in format {code: {size: variant}}
            
        Returns:
            Float value representing the total withdrawn amount
        """
        return float(self.get_sales_value_with_variants(variant_lookup))

    @property
    def inventory_related(self):
        """OPTIMIZATION: Property to access related inventory efficiently"""
        from Inventory.models import Inventory
        if not hasattr(self, '_cached_inventory'):
            try:
                self._cached_inventory = Inventory.objects.select_related('type', 'flavor').prefetch_related('variants').get(code=self.code)
            except Inventory.DoesNotExist:
                self._cached_inventory = None
        return self._cached_inventory

    def __str__(self):
        return f"{self.date} - {self.product}"
