from django.db import models
from django.conf import settings
from django.core.exceptions import ValidationError
import uuid
from django.db.models.signals import pre_save
from django.dispatch import receiver
from django.utils.text import slugify
from decimal import Decimal

class ProductType(models.Model):
    """Product type classification (e.g., Whiskey, Vodka, Lager, etc.)"""
    CATEGORY_CHOICES = [
        ('Liquor', 'Liquor'),
        ('Beer', 'Beer'),
        ('Country Liquor', 'Country Liquor'),
    ]

    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=110, unique=True, blank=True)
    description = models.TextField(blank=True)
    category = models.CharField(
        max_length=15,
        choices=CATEGORY_CHOICES,
        help_text="Which category this type belongs to"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']
        indexes = [
            models.Index(fields=['category', 'name']),
            # OPTIMIZATION: Add indexes for common query patterns
            models.Index(fields=['name']),
            models.Index(fields=['category']),
            models.Index(fields=['created_at']),
            models.Index(fields=['updated_at']),
            # OPTIMIZATION: Add composite indexes for filtering and sorting
            models.Index(fields=['name', 'category']),
            models.Index(fields=['category', 'created_at']),
        ]
        verbose_name = 'Product Type'
        verbose_name_plural = 'Product Types'

    def __str__(self):
        return f"{self.name} ({self.category})"


class ProductFlavor(models.Model):
    """Product flavor profiles (e.g., Citrus, Berry, Vanilla, etc.)"""
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=110, unique=True, blank=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']
        indexes = [
            # OPTIMIZATION: Add indexes for common query patterns
            models.Index(fields=['name']),
            models.Index(fields=['created_at']),
            models.Index(fields=['updated_at']),
            # OPTIMIZATION: Add composite indexes for filtering and sorting
            models.Index(fields=['name', 'created_at']),
        ]

    def __str__(self):
        return self.name

class Inventory(models.Model):
    CATEGORY_CHOICES = [
        ('Liquor', 'Liquor'),
        ('Beer', 'Beer'),
        ('Country Liquor', 'Country Liquor'),
    ]

    # Basic Fields
    image = models.ImageField(upload_to='product_images/', null=True, blank=True)
    code = models.CharField(max_length=20, unique=True, blank=True)    
    product = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    category = models.CharField(
        max_length=15,
        choices=CATEGORY_CHOICES,
        default='Liquor'
    )
    tags = models.JSONField(
        default=list,
        help_text="List of tags for the product"
    )
    brand = models.CharField(max_length=100)
    
    # New Fields
    type = models.ForeignKey(
        ProductType,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='inventories',
        help_text="Product type classification"
    )
    flavor = models.ForeignKey(
        ProductFlavor,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='inventories',
        db_column='flavor_id'  # Explicitly map to flavor_id column
    )

    # Audit Fields
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_inventory'
    )
    created_date = models.DateTimeField(auto_now_add=True)
    last_updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='updated_inventory'
    )
    last_updated_date = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['product', 'brand']),
            # OPTIMIZATION: Add critical index on code field for faster lookups
            models.Index(fields=['code'], name='inventory_code_idx'),
            # OPTIMIZATION: Add indexes for common query patterns
            models.Index(fields=['category']),
            models.Index(fields=['brand']),
            models.Index(fields=['created_date']),
            models.Index(fields=['last_updated_date']),
            models.Index(fields=['created_by']),
            models.Index(fields=['last_updated_by']),
            # OPTIMIZATION: Add composite indexes for filtering
            models.Index(fields=['category', 'brand']),
            models.Index(fields=['category', 'created_date']),
            models.Index(fields=['brand', 'created_date']),
            # OPTIMIZATION: Add additional strategic indexes for common query patterns
            models.Index(fields=['type_id', 'category']),  # For type-based filtering
            models.Index(fields=['flavor_id', 'category']),  # For flavor-based filtering
            models.Index(fields=['created_date', 'category']),  # For date-based filtering by category
            models.Index(fields=['last_updated_date', 'category']),  # For recent updates by category
            models.Index(fields=['product', 'category']),  # For product search within category
        ]

    def generate_code(self):
        """
        Generates inventory code in format: CAT-TTFF-ABCXYZ
        Where:
        - CAT: Category prefix
        - TT: Type ID (2 digits)
        - FF: Flavor ID (2 digits)
        - ABCXYZ: Product initials (3) + Brand initials (2)
        """
        # 1. Category prefix
        category_prefix = {
            'Liquor': 'LIQ',
            'Beer': 'BEER',
            'Country Liquor': 'CONLIQ'
        }.get(self.category, 'GEN')

        # 2. Get IDs - works for both new and existing objects
        type_id = getattr(self, 'type_id', 0) or 0
        flavor_id = getattr(self, 'flavor_id', 0) or 0  # This is the critical fix
        
        type_part = f"{type_id:02d}"  # Ensures 2-digit format
        flavor_part = f"{flavor_id:02d}"

        # 3. Product and Brand initials
        def get_initials(text, num_chars):
            words = text.split()[:num_chars]
            return ''.join([word[0].upper() for word in words]) if words else 'X'*num_chars

        product_initials = get_initials(self.product, 3)
        brand_initials = get_initials(self.brand, 2)

        return f"{category_prefix}-{type_part}{flavor_part}-{product_initials}{brand_initials}"

    def __str__(self):
        return f"{self.product} ({self.code})"

    def get_allowed_sizes(self):
        """Returns allowed sizes based on category"""
        if self.category == 'Beer':
            return ['650', '550', '350']
        elif self.category == 'Country Liquor':
            return ['F', 'N', '90']
        else:  # Liquor
            return ['2L', 'L', 'F', 'H', 'N', '90', '60']


class InventoryVariant(models.Model):
    SIZE_CHOICES = [
        ('2L', '2L'),
        ('L', 'L'),
        ('F', 'F'),
        ('H', 'H'),
        ('N', 'N'),
        ('90', '90'),
        ('60', '60'),
        ('650', '650ml'),
        ('550', '550ml'),
        ('350', '350ml'),
    ]
    

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name='variants'
    )
    size = models.CharField(max_length=10, choices=SIZE_CHOICES)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    cost_price = models.DecimalField(max_digits=10, decimal_places=2, default=0.0)  # Added for profit calculation
    stock = models.PositiveIntegerField()
    value = models.DecimalField(max_digits=12, decimal_places=2, blank=True)
    threshold = models.PositiveIntegerField(default=0)
    barcode = models.CharField(max_length=100, unique=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=[
            ('in_stock', 'In Stock'),
            ('low_stock', 'Low Stock'),
            ('out_of_stock', 'Out of Stock')
        ],
        default='in_stock'
    )
    last_updated_date = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['inventory', 'size']),
            # OPTIMIZATION: Add composite index for variant lookups to eliminate N+1 queries
            models.Index(fields=['inventory', 'size'], name='inv_variant_inv_size_idx'),
            # OPTIMIZATION: Add indexes for common query patterns
            models.Index(fields=['stock']),
            models.Index(fields=['price']),
            models.Index(fields=['status']),
            models.Index(fields=['barcode']),
            # OPTIMIZATION: Add composite indexes for filtering
            models.Index(fields=['inventory', 'stock']),
            models.Index(fields=['inventory', 'status']),
            models.Index(fields=['stock', 'status']),
            models.Index(fields=['price', 'stock']),
            # OPTIMIZATION: Add index for threshold-based queries
            models.Index(fields=['stock', 'threshold']),
            # OPTIMIZATION: Add composite index for inventory operations
            models.Index(fields=['inventory', 'size', 'status']),
            # OPTIMIZATION: Add additional strategic indexes for performance
            models.Index(fields=['inventory', 'last_updated_date']),  # For recent variant updates
            models.Index(fields=['status', 'last_updated_date']),  # For status-based queries with date
            models.Index(fields=['inventory', 'price', 'stock']),  # For value calculations
            models.Index(fields=['threshold', 'stock', 'status']),  # For stock level monitoring
        ]

    def generate_barcode(self):
        """Generate barcode from inventory code + size + random chars"""
        if not self.inventory.code:
            self.inventory.save()  # Ensure inventory has a code
        base = f"{self.inventory.code}-{self.size}"
        return f"{base}-{uuid.uuid4().hex[:4].upper()}"

    def save(self, *args, **kwargs):
        # Calculate value
        if self.price and self.stock:
            self.value = self.price * self.stock
        else:
            self.value = Decimal('0.00')

        # Auto status
        if self.stock == 0:
            self.status = 'out_of_stock'
        elif self.stock <= self.threshold:
            self.status = 'low_stock'
        else:
            self.status = 'in_stock'

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.inventory.code} - {self.size} (Stock: {self.stock})"


# Signals
@receiver(pre_save, sender=Inventory)
def set_inventory_code(sender, instance, **kwargs):
    """Auto-generate inventory code before saving if not already set."""
    if not instance.code:
        try:
            instance.code = instance.generate_code()
        except Exception as e:
            # Fallback to UUID if generation fails
            prefix = {
                'Liquor': 'LIQ',
                'Beer': 'BEER',
                'Country Liquor': 'CL'
            }.get(instance.category, 'INV')

            instance.code = f"{prefix}-{uuid.uuid4().hex[:6].upper()}"

@receiver(pre_save, sender=InventoryVariant)
def set_variant_barcode(sender, instance, **kwargs):
    """Auto-generate barcode before saving if not already set"""
    if not instance.barcode:
        instance.barcode = instance.generate_barcode()

@receiver(pre_save, sender=ProductType)
@receiver(pre_save, sender=ProductFlavor)
def set_slug(sender, instance, **kwargs):
    """Auto-generate slug for ProductType and ProductFlavor"""
    if not instance.slug:
        if sender == ProductType:
            instance.slug = slugify(f"{instance.category}-{instance.name}")
        else:
            instance.slug = slugify(instance.name)