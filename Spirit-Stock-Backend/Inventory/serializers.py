from django.db import IntegrityError
from rest_framework.exceptions import ValidationError
from rest_framework import serializers
from .models import Inventory, InventoryVariant, ProductType, ProductFlavor
from django.contrib.auth import get_user_model
from rest_framework.exceptions import ValidationError
from django.core.validators import MinValueValidator
import uuid
from django.db import transaction


User = get_user_model()

class UserSerializer(serializers.ModelSerializer):
    """Serializer for user details in inventory responses"""
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name']
        read_only_fields = fields

class ProductTypeSerializer(serializers.ModelSerializer):
    """Serializer for product types"""
    class Meta:
        model = ProductType
        fields = ['id', 'name', 'description', 'category', 'created_at', 'updated_at']
        read_only_fields = ['created_at', 'updated_at']
        extra_kwargs = {
            'name': {'trim_whitespace': True},
            'category': {'help_text': "Category this type belongs to"}
        }

class ProductFlavorSerializer(serializers.ModelSerializer):
    """Serializer for product flavors"""
    class Meta:
        model = ProductFlavor
        fields = ['id', 'name', 'description', 'created_at', 'updated_at']
        read_only_fields = ['created_at', 'updated_at']
        extra_kwargs = {
            'name': {'trim_whitespace': True}
        }

class InventoryVariantSerializer(serializers.ModelSerializer):
    """Serializer for inventory variants with automatic value/status calculation"""
    price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)],
        required=True
    )
    stock = serializers.IntegerField(min_value=0, required=True)
    threshold = serializers.IntegerField(min_value=0, required=False, default=0)
    barcode = serializers.CharField(
        read_only=True,
        help_text="Auto-generated barcode (format: INVENTORYCODE-SIZE-RANDOM)"
    )

    class Meta:
        model = InventoryVariant
        fields = [
            'id', 'size', 'price', 'stock', 'value', 
            'threshold', 'barcode', 'status', 'last_updated_date'
        ]
        read_only_fields = ['value', 'status', 'last_updated_date']
        extra_kwargs = {
            'barcode': {'required': True}
        }

    def validate_size(self, value):
        """Validate size against parent inventory's allowed sizes"""
        if 'inventory' in self.context:
            inventory = self.context['inventory']
            if value not in inventory.get_allowed_sizes():
                raise ValidationError(
                    f"Invalid size for category {inventory.category}. "
                    f"Allowed sizes: {', '.join(inventory.get_allowed_sizes())}"
                )
        return value

    def validate(self, data):
        """Auto-calculate status"""
        inventory = self.context.get('inventory')
        size = data.get('size')
        instance = self.instance

        # Auto-calculate status
        stock = data.get('stock', instance.stock if instance else 0)
        threshold = data.get('threshold', instance.threshold if instance else 0)

        if stock == 0:
            data['status'] = 'out_of_stock'
        elif stock <= threshold:
            data['status'] = 'low_stock'
        else:
            data['status'] = 'in_stock'

        return data

class InventorySerializer(serializers.ModelSerializer):
    """Main inventory serializer with type and flavors support"""
    created_by = UserSerializer(read_only=True)
    last_updated_by = UserSerializer(read_only=True)
    variants = InventoryVariantSerializer(many=True, required=False)

    # Show full details in response
    type = ProductTypeSerializer(read_only=True)
    flavor = ProductFlavorSerializer(read_only=True)

    # Accept just the ID in input
    type_id = serializers.PrimaryKeyRelatedField(
        queryset=ProductType.objects.all(),
        source='type',
        write_only=True,
        required=False,
        allow_null=True,
        help_text="ID of the product type"
    )

    flavor_id = serializers.PrimaryKeyRelatedField(
        queryset=ProductFlavor.objects.all(),
        source='flavor',
        write_only=True,
        required=False,
        allow_null=True,
        help_text="ID of the product flavor"
    )


    code = serializers.CharField(
        max_length=20,
        required=False,
        allow_blank=True,
        help_text="Auto-generated product code (leave blank for auto-generation)"
    )
    product = serializers.CharField(
        max_length=255,
        required=True,
        allow_blank=False,
        help_text="Name of the product"
    )
    description = serializers.CharField(
        required=True,
        allow_blank=False,
        help_text="Detailed product description"
    )
    category = serializers.ChoiceField(
        choices=Inventory.CATEGORY_CHOICES,
        required=True
    )
    tags = serializers.ListField(
        child=serializers.CharField(max_length=50),
        required=False,
        default=[]
    )
    brand = serializers.CharField(
        required=True,
        allow_blank=False,
        help_text="Brand name"
    )
    image = serializers.ImageField(
        required=False,
        allow_null=True,
        help_text="Product image"
    )

    class Meta:
        model = Inventory
        fields = [
            'id', 'code', 'product', 'description', 'category', 'tags', 'brand',
            'image', 'type', 'type_id', 'flavor', 'flavor_id', 'created_by',
            'last_updated_by', 'created_date', 'last_updated_date', 'variants'
        ]
        read_only_fields = [
            'id', 'created_by', 'last_updated_by', 
            'created_date', 'last_updated_date'
        ]

    def validate(self, data):
        """Validate required variant fields"""
            
        # Existing variant validation
        variants_data = data.get('variants', [])
        for variant_data in variants_data:
            if not variant_data.get('size'):
                raise ValidationError({
                    'variants': "Size is required for all variants"
                })
            if variant_data.get('price') is None:
                raise ValidationError({
                    'variants': "Price is required for all variants"
                })
                
        return data


    def create(self, validated_data):
        """
        OPTIMIZATION: Enhanced create method with bulk variant creation
        while preserving all existing functionality and response format
        """

        variants_data = validated_data.pop('variants', [])
        flavor_id = validated_data.pop('flavor_id', None)
        request = self.context.get('request')

        if request and request.user.is_authenticated:
            validated_data['created_by'] = request.user

        try:
            # OPTIMIZATION: Create inventory with optimized database operation
            if flavor_id is not None:
                inventory = Inventory.objects.create(
                    **validated_data,
                    flavor_id=flavor_id
                )
            else:
                inventory = Inventory.objects.create(
                    **validated_data
                )

            # OPTIMIZATION: Bulk create variants for better performance
            if variants_data:
                variant_objects = []
                for variant_data in variants_data:
                    # OPTIMIZATION: Pre-calculate status and value to avoid additional queries
                    stock = variant_data.get('stock', 0)
                    threshold = variant_data.get('threshold', 0)
                    price = variant_data.get('price', 0)
                    
                    # Auto-calculate status
                    if stock == 0:
                        status = 'out_of_stock'
                    elif stock <= threshold:
                        status = 'low_stock'
                    else:
                        status = 'in_stock'
                    
                    # Auto-calculate value
                    value = price * stock if price and stock else 0
                    
                    # Generate barcode
                    barcode = f"{inventory.code}-{variant_data.get('size')}-{uuid.uuid4().hex[:4].upper()}"
                    
                    variant_objects.append(InventoryVariant(
                        inventory=inventory,
                        size=variant_data.get('size'),
                        price=variant_data.get('price'),
                        stock=stock,
                        threshold=threshold,
                        status=status,
                        value=value,
                        barcode=barcode
                    ))
                
                # OPTIMIZATION: Bulk create all variants in a single database operation
                InventoryVariant.objects.bulk_create(variant_objects)

            return inventory

        except IntegrityError as e:
            if 'inventory_code' in str(e).lower() or 'unique constraint' in str(e).lower():
                raise ValidationError({"code": ["Looks like you're trying to create a duplicate. Try using a unique code."]})
            raise ValidationError({"error": "A database error occurred", "details": str(e)})

    def update(self, instance, validated_data):
        """Update inventory, including type, flavor, and variants"""
    
        variants_data = validated_data.pop('variants', [])
        request = self.context.get('request')
    
        # ✅ Corrected: Get 'type_id' and 'flavor_id' (not 'type' or 'flavor')
        type_obj = validated_data.pop('type', None)
        flavor_obj = validated_data.pop('flavor', None)
    
        if type_obj:
            instance.type = type_obj
        if flavor_obj:
            instance.flavor = flavor_obj
    
        try:
            # Update other fields
            for attr, value in validated_data.items():
                setattr(instance, attr, value)
    
            if request and request.user.is_authenticated:
                instance.last_updated_by = request.user
    
            instance.save()
    
            # OPTIMIZATION: Replace variants with bulk operations
            if variants_data is not None:
                instance.variants.all().delete()
                
                # OPTIMIZATION: Bulk create new variants
                if variants_data:
                    variant_objects = []
                    for variant_data in variants_data:
                        # OPTIMIZATION: Pre-calculate status and value
                        stock = variant_data.get('stock', 0)
                        threshold = variant_data.get('threshold', 0)
                        price = variant_data.get('price', 0)
                        
                        # Auto-calculate status
                        if stock == 0:
                            status = 'out_of_stock'
                        elif stock <= threshold:
                            status = 'low_stock'
                        else:
                            status = 'in_stock'
                        
                        # Auto-calculate value
                        value = price * stock if price and stock else 0
                        
                        # Generate barcode
                        barcode = f"{instance.code}-{variant_data.get('size')}-{uuid.uuid4().hex[:4].upper()}"
                        
                        variant_objects.append(InventoryVariant(
                            inventory=instance,
                            size=variant_data.get('size'),
                            price=variant_data.get('price'),
                            stock=stock,
                            threshold=threshold,
                            status=status,
                            value=value,
                            barcode=barcode
                        ))
                    
                    # OPTIMIZATION: Bulk create all variants in a single database operation
                    InventoryVariant.objects.bulk_create(variant_objects)
    
            return instance
    
        except IntegrityError as e:
            if 'inventory_code' in str(e).lower() or 'unique constraint' in str(e).lower():
                raise ValidationError({
                    "code": ["You are attempting to update the record with a duplicate value. Please ensure the code remains unique."]
                })
            raise ValidationError({"error": "A database error occurred", "details": str(e)})


    def to_representation(self, instance):
        """
        ULTRA-OPTIMIZED: Custom representation with pre-calculated aggregated fields
        Eliminates expensive fallback logic and database queries for maximum performance
        """
        representation = super().to_representation(instance)
        
        # ULTRA-OPTIMIZATION: Always use pre-calculated aggregated fields from optimized queryset
        # This eliminates all fallback logic and additional database queries
        # The queryset is guaranteed to have these fields due to the optimized get_queryset method
        total_stock = getattr(instance, 'total_stock', 0) or 0
        total_value = float(getattr(instance, 'total_value', 0) or 0)
        low_stock_count = getattr(instance, 'low_stock_count', 0) or 0
        out_of_stock_count = getattr(instance, 'out_of_stock_count', 0) or 0
        variant_count = getattr(instance, 'variant_count', 0) or 0
        
        # ULTRA-OPTIMIZATION: Pre-calculate rounded value to avoid repeated calculations
        rounded_total_value = round(total_value, 2)
        
        representation['summary'] = {
            'total_stock': total_stock,
            'total_value': rounded_total_value,
            'low_stock_variants': low_stock_count,
            'out_of_stock_variants': out_of_stock_count,
            'variant_count': variant_count
        }
        
        return representation

# Removed lightweight serializer to preserve original response format

class BulkInventoryCreateSerializer(serializers.Serializer):
    """
    Serializer for bulk creation of inventory records.
    Accepts an array of inventory items and validates them before creation.
    """
    items = serializers.ListField(
        child=InventorySerializer(),
        min_length=1,
        max_length=100,  # Limit to 100 items for safety
        help_text="Array of inventory items to create (max 100 items)"
    )

    def validate_items(self, value):
        """
        Validate each item in the bulk creation request.
        Ensures all required fields are present and valid.
        """
        if not value:
            raise ValidationError("At least one inventory item is required.")
        
        if len(value) > 100:
            raise ValidationError("Maximum 100 items allowed for bulk creation.")
        
        # Collect all codes and barcodes for duplicate validation
        codes_to_check = []
        barcodes_to_check = []
        
        # Validate each item individually
        for i, item_data in enumerate(value):
            if not item_data:
                raise ValidationError(f"Item at index {i} is empty.")
            
            # Check required fields
            required_fields = ['product', 'description', 'category', 'brand']
            for field in required_fields:
                if not item_data.get(field):
                    raise ValidationError(f"Item at index {i}: {field} is required.")
            
            # Collect codes for duplicate validation
            if item_data.get('code'):
                codes_to_check.append((i, item_data['code']))
            
            # Validate variants if present
            variants = item_data.get('variants', [])
            if variants:
                for j, variant in enumerate(variants):
                    if not variant.get('size'):
                        raise ValidationError(f"Item at index {i}, variant at index {j}: size is required.")
                    if variant.get('price') is None:
                        raise ValidationError(f"Item at index {i}, variant at index {j}: price is required.")
                    if variant.get('stock') is None:
                        raise ValidationError(f"Item at index {i}, variant at index {j}: stock is required.")
        
        # Check for duplicate codes in the request data
        seen_codes = set()
        for i, code in codes_to_check:
            if code in seen_codes:
                raise ValidationError(f"Item at index {i}: Duplicate code '{code}' found in the request. Each item must have a unique code.")
            seen_codes.add(code)
        
        # Check for existing codes in database (only if codes are provided)
        if codes_to_check:
            existing_codes = set(Inventory.objects.filter(
                code__in=[code for _, code in codes_to_check]
            ).values_list('code', flat=True))
            
            for i, code in codes_to_check:
                if code in existing_codes:
                    raise ValidationError(f"Item at index {i}: Code '{code}' already exists in the system. Please use a unique code for this item.")
        
        # Check for potential barcode conflicts in variants
        # This helps prevent barcode conflicts that might occur during creation
        for i, item_data in enumerate(value):
            variants = item_data.get('variants', [])
            if variants:
                # Check if any variants might conflict with existing barcodes
                # We can't predict the exact barcode since it's auto-generated,
                # but we can check if the inventory code + size combination might cause issues
                if item_data.get('code'):
                    inventory_code = item_data['code']
                    for j, variant in enumerate(variants):
                        size = variant.get('size')
                        if size:
                            # Check if this inventory code + size combination already exists
                            existing_variants = InventoryVariant.objects.filter(
                                inventory__code=inventory_code,
                                size=size
                            ).exists()
                            
                            if existing_variants:
                                raise ValidationError(
                                    f"Item at index {i}, variant at index {j}: "
                                    f"A variant with size '{size}' already exists for inventory code '{inventory_code}'. "
                                    f"Each size should be unique per inventory item."
                                )
        
        return value

    def create(self, validated_data):
        """
        Bulk create inventory records with proper error handling and transaction management.
        Returns detailed results including success count and any errors.
        """
        items_data = validated_data['items']
        created_items = []
        errors = []
        
        try:
            with transaction.atomic():
                for i, item_data in enumerate(items_data):
                    try:
                        # Extract variants data
                        variants_data = item_data.pop('variants', [])
                        flavor_id = item_data.pop('flavor_id', None)
                        
                        # Create a copy of item_data for creation (to avoid modifying original)
                        creation_data = item_data.copy()
                        
                        # Get request from context for user tracking
                        request = self.context.get('request')
                        if request and request.user.is_authenticated:
                            creation_data['created_by'] = request.user
                        
                        # Create inventory item
                        if flavor_id is not None:
                            inventory = Inventory.objects.create(
                                **creation_data,
                                flavor_id=flavor_id
                            )
                        else:
                            inventory = Inventory.objects.create(**creation_data)
                        
                        # Create variants if provided
                        if variants_data:
                            variant_objects = []
                            for variant_data in variants_data:
                                # Pre-calculate status and value
                                stock = variant_data.get('stock', 0)
                                threshold = variant_data.get('threshold', 0)
                                price = variant_data.get('price', 0)
                                
                                # Auto-calculate status
                                if stock == 0:
                                    status = 'out_of_stock'
                                elif stock <= threshold:
                                    status = 'low_stock'
                                else:
                                    status = 'in_stock'
                                
                                # Auto-calculate value
                                value = price * stock if price and stock else 0
                                
                                # Generate barcode
                                barcode = f"{inventory.code}-{variant_data.get('size')}-{uuid.uuid4().hex[:4].upper()}"
                                
                                variant_objects.append(InventoryVariant(
                                    inventory=inventory,
                                    size=variant_data.get('size'),
                                    price=variant_data.get('price'),
                                    stock=stock,
                                    threshold=threshold,
                                    status=status,
                                    value=value,
                                    barcode=barcode
                                ))
                            
                            # Bulk create variants
                            InventoryVariant.objects.bulk_create(variant_objects)
                        
                        # Add to created items
                        created_items.append({
                            'index': i,
                            'id': inventory.id,
                            'code': inventory.code,
                            'product': inventory.product,
                            'status': 'created'
                        })
                        
                    except IntegrityError as e:
                        # Handle database integrity errors with consistent messaging
                        error_message = self._get_integrity_error_message(e, i)
                        errors.append({
                            'index': i,
                            'error': error_message,
                            'data': item_data,
                            'type': 'integrity_error'
                        })
                        
                        # Continue with next item instead of failing entire batch
                        continue
                        
                    except Exception as e:
                        # Add to errors list
                        errors.append({
                            'index': i,
                            'error': str(e),
                            'data': item_data,
                            'type': 'general_error'
                        })
                        
                        # Continue with next item instead of failing entire batch
                        continue
                
                # If no items were created successfully, raise an error
                if not created_items:
                    # Provide more specific error information when all items fail
                    if errors:
                        # Check if all errors are related to duplicates
                        duplicate_errors = [e for e in errors if 'duplicate' in e.get('error', '').lower() or 'already exists' in e.get('error', '').lower()]
                        if len(duplicate_errors) == len(errors):
                            # All errors are duplicate-related
                            if len(duplicate_errors) == 1:
                                error_summary = "A duplicate entry was detected. Please ensure each item has a unique code before submitting."
                            else:
                                error_summary = f"Multiple duplicate entries were detected ({len(duplicate_errors)} items). Please ensure each item has a unique code before submitting."
                            raise ValidationError(error_summary)
                        else:
                            # Mixed error types
                            error_summary = f"{len(errors)} items could not be processed. Please review the data and try again."
                            raise ValidationError(error_summary)
                    else:
                        raise ValidationError("No items were created successfully. Please check your data and try again.")
                
                return {
                    'created_count': len(created_items),
                    'error_count': len(errors),
                    'total_count': len(items_data),
                    'created_items': created_items,
                    'errors': errors,
                    'success': len(errors) == 0
                }
                
        except Exception as e:
            # Re-raise the error to be handled by the view
            raise ValidationError(f"Bulk creation failed: {str(e)}")
    
    def _get_integrity_error_message(self, integrity_error, item_index):
        """
        Convert database integrity errors to user-friendly messages.
        Matches the error messaging style of the single inventory creation API.
        """
        error_str = str(integrity_error).lower()
        
        if 'inventory_code' in error_str or 'unique constraint' in error_str or 'duplicate key' in error_str:
            if 'code' in error_str:
                return "A duplicate inventory code was detected. Please use a unique code for this item."
            else:
                return "A duplicate record was detected. Please ensure all values are unique before submitting."
        elif 'barcode' in error_str:
            return "A duplicate barcode was detected. This usually occurs when the same product variant already exists."
        elif 'product' in error_str and 'brand' in error_str:
            return "A product with this name and brand combination already exists. Please use a unique combination."
        else:
            return "A database constraint violation occurred. Please review your data and ensure all required fields are properly filled."