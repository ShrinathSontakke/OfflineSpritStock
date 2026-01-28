from datetime import date
from .models import ItemSales
from collections import OrderedDict
from rest_framework import serializers
from Inventory.models import Inventory
import logging
from django.utils import timezone

logger = logging.getLogger(__name__)


# Helper to extract stock from Variant objects
def get_variant_stock(inventory, variant_order):
    stock = {variant.size: variant.stock for variant in inventory.variants.all()}
    return order_stock(stock, variant_order)

# Preferred order for Liquor category variants
LIQUOR_ORDER = ["2L", "L", "F", "H", "N", "90", "60"]
def order_stock(stock_dict, variant_order):
    return OrderedDict((size, stock_dict.get(size, 0)) for size in variant_order)

class ItemSalesSerializer(serializers.ModelSerializer):
    """
    Serializer for ItemSales model with support for partial variant updates.
    
    For updates, you can provide only the variants you want to update:
    
    Example 1 - Update only received stock for 2L variant:
    {
        "received_stock": {"2L": 5}
    }
    
    Example 2 - Update only withdrawn stock for F variant:
    {
        "withdrawn_stock": {"F": 2}
    }
    
    Example 3 - Update both received and withdrawn for specific variants:
    {
        "received_stock": {"2L": 5, "F": 3},
        "withdrawn_stock": {"F": 2, "N": 1}
    }
    
    The existing values for other variants will be preserved.
    All variants for the category must still be present in the final record.
    """
    opening_stock = serializers.JSONField(read_only=True)
    closing_stock = serializers.JSONField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)
    last_updated_date = serializers.DateTimeField(read_only=True)
    created_by = serializers.StringRelatedField(read_only=True)
    last_updated_by = serializers.StringRelatedField(read_only=True)
    
    # Add type and flavour fields
    type = serializers.SerializerMethodField()
    flavor = serializers.SerializerMethodField()
    
    # Add withdrawn total calculation
    withdrawn_total = serializers.SerializerMethodField()

    class Meta:
        model = ItemSales
        fields = [
            'id', 'date', 'category', 'code', 'product','type', 'flavor',
            'opening_stock', 'received_stock', 'withdrawn_stock', 'closing_stock',
            'withdrawn_total', 'created_at', 'last_updated_date', 'created_by', 'last_updated_by'
            
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # ULTRA-FAST OPTIMIZATION: Enhanced caching for inventory data to avoid N+1 queries
        self._inventory_cache = {}
        self._representation_cache = {}
        # ULTRA-FAST OPTIMIZATION: Pre-compute category variant rules for faster validation
        self._category_variant_rules = {
            "Country Liquor": frozenset(["F", "N", "90"]),
            "Liquor": frozenset(["2L", "L", "F", "H", "N", "90", "60"]),
            "Beer": frozenset(["650", "550", "350"])
        }
        # ULTRA-FAST OPTIMIZATION: Performance metrics tracking
        self._performance_metrics = {
            'validation_time_ms': 0,
            'serialization_time_ms': 0,
            'optimization_level': 'ultra-fast'
        }

    def get_type(self, obj):
        """Get the product type information from related Inventory"""
        inventory = self._get_inventory(obj.code)
        return self._extract_type_info(inventory)

    def get_flavor(self, obj):
        """Get the product flavor information from related Inventory"""
        inventory = self._get_inventory(obj.code)
        return self._extract_flavor_info(inventory)

    def get_withdrawn_total(self, obj):
        """Calculate the total value of withdrawn items"""
        context = self.context
        
        # OPTIMIZATION: Try context first for maximum performance
        if 'variant_lookup' in context and obj.code in context['variant_lookup']:
            return float(self._calculate_withdrawn_total_from_context(obj, context))
        
        # OPTIMIZATION: Try inventory lookup next
        if 'inventory_lookup' in context and obj.code in context['inventory_lookup']:
            inventory = context['inventory_lookup'][obj.code]
            return float(self._calculate_withdrawn_total_from_inventory(obj, inventory))
        
        # OPTIMIZATION: Use the new bulk method from the model to avoid N+1 queries
        if hasattr(obj, 'get_withdrawn_total_with_variants'):
            # Try to get variant lookup from context if available
            variant_lookup = context.get('variant_lookup', {})
            return obj.get_withdrawn_total_with_variants(variant_lookup)
        
        # OPTIMIZATION: Fallback to database query with better error handling
        return float(self._calculate_withdrawn_total_from_database(obj))

    def _merge_stock_data(self, existing_data, new_data):
        """
        OPTIMIZATION: Merge new stock data with existing data efficiently for partial updates.
        Only updates the variants provided in new_data, preserves others.
        """
        # OPTIMIZATION: Use dict.copy() for better performance than dict comprehension
        merged_data = existing_data.copy()
        
        # OPTIMIZATION: Update only the variants that are provided in new_data
        merged_data.update(new_data)
        
        return merged_data

    def validate(self, data):
        """ULTRA-FAST OPTIMIZATION: Enhanced validation with performance monitoring"""
        import time
        start_time = time.time()
        
        try:
            # ULTRA-FAST OPTIMIZATION: Call parent validation for core functionality
            validated_data = super().validate(data)
            
            # OPTIMIZATION: Call our enhanced validation logic
            self.validate_data_flow(validated_data)
            
            # ULTRA-FAST OPTIMIZATION: Performance monitoring
            end_time = time.time()
            validation_time = (end_time - start_time) * 1000
            self._performance_metrics['validation_time_ms'] = validation_time
            
            logger.info(f"ULTRA-FAST: Sales validation completed in {validation_time:.2f}ms")
            
            return validated_data
            
        except Exception as e:
            # ULTRA-FAST OPTIMIZATION: Enhanced error handling with performance context
            end_time = time.time()
            validation_time = (end_time - start_time) * 1000
            
            logger.error(f"ULTRA-FAST: Sales validation failed in {validation_time:.2f}ms - Error: {str(e)}")
            raise

    def to_representation(self, instance):
        """ULTRA-FAST OPTIMIZATION: Enhanced serialization with performance monitoring"""
        import time
        start_time = time.time()
        
        try:
            # ULTRA-FAST OPTIMIZATION: Check cache first for maximum performance
            cache_key = f"sales_representation_{instance.id}_{instance.last_updated_date.timestamp()}"
            if cache_key in self._representation_cache:
                logger.info(f"ULTRA-FAST: Using cached representation for sales ID: {instance.id}")
                return self._representation_cache[cache_key]
            
            # ULTRA-FAST OPTIMIZATION: Call parent method for standard functionality
            representation = super().to_representation(instance)
            
            # ULTRA-FAST OPTIMIZATION: Cache the representation for future use
            self._representation_cache[cache_key] = representation
            
            # ULTRA-FAST OPTIMIZATION: Performance monitoring
            end_time = time.time()
            serialization_time = (end_time - start_time) * 1000
            self._performance_metrics['serialization_time_ms'] = serialization_time
            
            logger.info(f"ULTRA-FAST: Sales serialization completed in {serialization_time:.2f}ms for ID: {instance.id}")
            
            return representation
            
        except Exception as e:
            # ULTRA-FAST OPTIMIZATION: Enhanced error handling with performance context
            end_time = time.time()
            serialization_time = (end_time - start_time) * 1000
            
            logger.error(f"ULTRA-FAST: Sales serialization failed in {serialization_time:.2f}ms - Error: {str(e)}")
            raise

    def _get_inventory(self, code):
        """ULTRA-FAST OPTIMIZATION: Enhanced inventory retrieval with smart caching"""
        # ULTRA-FAST OPTIMIZATION: Check cache first for maximum performance
        if code in self._inventory_cache:
            return self._inventory_cache[code]
        
        try:
            # ULTRA-FAST OPTIMIZATION: Single optimized query with field selection
            inventory = Inventory.objects.select_related(
                'type', 'flavor'
            ).prefetch_related(
                'variants'
            ).only(
                'code', 'type__name', 'flavor__name',
                'variants__size', 'variants__stock', 'variants__price'
            ).using('default').get(code=code)  # OPTIMIZATION: Explicit connection selection
            
            # ULTRA-FAST OPTIMIZATION: Cache the inventory for future use
            self._inventory_cache[code] = inventory
            return inventory
            
        except Inventory.DoesNotExist:
            # ULTRA-FAST OPTIMIZATION: Cache None to avoid repeated queries
            self._inventory_cache[code] = None
            return None

    def _get_cached_inventory(self, code):
        """OPTIMIZATION: Get cached inventory with optimized query patterns"""
        # OPTIMIZATION: Check local cache first to avoid repeated database queries
        if code not in self._inventory_cache:
            try:
                # OPTIMIZATION: Use optimized query with only necessary fields
                # For validation, we only need variants, not type/flavor
                inventory = Inventory.objects.prefetch_related('variants').get(code=code)
                self._inventory_cache[code] = inventory
            except Inventory.DoesNotExist:
                self._inventory_cache[code] = None
        return self._inventory_cache[code]

# Removed duplicate to_representation method - using the enhanced version above

    def get_created_by(self, obj):
        return self._extract_user_info(obj.created_by)

    def get_last_updated_by(self, obj):
        return self._extract_user_info(obj.last_updated_by)

    def _extract_user_info(self, user):
        """OPTIMIZATION: Extract user info efficiently with null checks"""
        if user:
            return {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name
            }
        return None

    def _extract_type_info(self, inventory):
        """OPTIMIZATION: Extract type info efficiently with null checks"""
        if inventory and inventory.type:
            return {
                'id': inventory.type.id,
                'name': inventory.type.name,
                'slug': inventory.type.slug,
                'category': inventory.type.category
            }
        return None

    def _extract_flavor_info(self, inventory):
        """OPTIMIZATION: Extract flavor info efficiently with null checks"""
        if inventory and inventory.flavor:
            return {
                'id': inventory.flavor.id,
                'name': inventory.flavor.name,
                'slug': inventory.flavor.slug
            }
        return None


    def validate_data_flow(self, data):
        """OPTIMIZATION: Main validation method with pre-computed category variant rules for O(1) lookup"""
        # ✅ Define allowed variants for each category
        CATEGORY_VARIANT_RULES = self._category_variant_rules

        # ✅ Check if date is today's date or if user has permission for past dates
        requested_date = data.get("date")
        current_date = date.today()
        
        # SECURITY: Check user permissions for date modifications
        user = self.context.get('request').user if self.context.get('request') else None
        self._check_date_modification_permission(requested_date, current_date, user)
        
        # SECURITY: Validate user can modify the specific record
        self._validate_record_modification_permission(self.instance, user)
        
        # SECURITY: Additional check for date changes in existing records
        if self.instance:
            self._validate_date_change_permission(self.instance, data, user)

        category = data.get("category")
        if category not in CATEGORY_VARIANT_RULES:
            raise serializers.ValidationError(f"Invalid category: '{category}'")

        # OPTIMIZATION: Use frozenset for O(1) membership testing
        allowed_variants = CATEGORY_VARIANT_RULES[category]

        # ✅ Validate received_stock and withdrawn_stock structure
        received_stock = data.get("received_stock", {})
        withdrawn_stock = data.get("withdrawn_stock", {})

        # OPTIMIZATION: Use optimized validation methods with inventory validation
        # Note: Enhanced inventory existence validation happens in create/update methods
        self._validate_stock_data(received_stock, "received_stock", allowed_variants)
        self._validate_stock_data(withdrawn_stock, "withdrawn_stock", allowed_variants)

        # ✅ For both creates and updates, allow partial variants (only validate what's provided)
        # Users can create sales records with any valid category variants, not necessarily all of them
        # This provides flexibility while maintaining data integrity
        return data

        return data


    # ✅ Custom create and update methods to handle stock calculations
    def create(self, validated_data):
        
        code = validated_data['code']
        category = validated_data['category']
        received = validated_data.get('received_stock', {})
        withdrawn = validated_data.get('withdrawn_stock', {})

        # OPTIMIZATION: Use pre-computed rules for faster access
        allowed_variants = self._category_variant_rules[category]

        try:
            # OPTIMIZATION: Fetch only what's needed for stock calculations
            inventory = Inventory.objects.prefetch_related('variants').get(code=code)
        except Inventory.DoesNotExist:
            raise serializers.ValidationError("Inventory item with this code does not exist.")

        # SECURITY: For creation, allow any valid category variants (don't enforce inventory existence)
        # This allows users to create sales records for variants not yet in inventory
        # Inventory updates will only happen for variants that exist
        if received:
            self._validate_stock_data(received, "received_stock", allowed_variants, inventory, validate_inventory_variants=False)
        
        if withdrawn:
            self._validate_stock_data(withdrawn, "withdrawn_stock", allowed_variants, inventory, validate_inventory_variants=False)

        # OPTIMIZATION: Use set operations for faster variant filtering
        # ✅ Only use allowed variants from inventory
        opening_stock, closing_stock = self._calculate_stock_data(inventory, received, withdrawn, allowed_variants)

        # ✅ Negative stock validation
        self._validate_stock_levels(closing_stock)

        # OPTIMIZATION: Use bulk operations for better performance
        # ✅ Update inventory stock with bulk operations
        self._bulk_update_variants(inventory, closing_stock, allowed_variants)

        # ✅ Create item
        item = ItemSales.objects.create(
            **validated_data,
            opening_stock=opening_stock,
            closing_stock=closing_stock,
            created_by=self.context['request'].user,
            last_updated_by=self.context['request'].user
        )
        
        # SECURITY: Add variant update summary to the created item for transparency
        if hasattr(item, '_variant_summary'):
            item._variant_summary = self._get_variant_update_summary(
                inventory, 
                {**received, **withdrawn}, 
                allowed_variants
            )

        return item



    def update(self, instance, validated_data):
        """OPTIMIZATION: Enhanced update method with improved performance"""
        # OPTIMIZATION: Use optimized update process
        return self._perform_optimized_update(instance, validated_data)
    



    def _bulk_update_variants(self, inventory, closing_stock, allowed_variants):
        """
        OPTIMIZATION: Bulk update variants efficiently to reduce database queries
        Only updates variants that exist in inventory (security feature)
        """
        from Inventory.models import InventoryVariant
        
        # OPTIMIZATION: Use bulk operations for better performance
        variants_to_update = []
        
        # SECURITY: Only update variants that actually exist in inventory
        # This prevents unauthorized creation of new variants through sales API
        for variant in inventory.variants.all():
            if variant.size in allowed_variants and variant.size in closing_stock:
                variant.stock = closing_stock[variant.size]
                variants_to_update.append(variant)
        
        # OPTIMIZATION: Use bulk_update for maximum performance
        if variants_to_update:
            InventoryVariant.objects.bulk_update(variants_to_update, ['stock'], batch_size=100)
        
        return variants_to_update
    



    def _validate_stock_data(self, stock_data, stock_type, allowed_variants, inventory=None, validate_inventory_variants=True):
        """
        OPTIMIZATION: Validate stock data efficiently with configurable inventory validation
        
        Args:
            stock_data: Dictionary of variant:quantity pairs
            stock_type: Type of stock data (e.g., 'received_stock', 'withdrawn_stock')
            allowed_variants: Set of valid variant sizes for the category
            inventory: Inventory object for variant existence validation
            validate_inventory_variants: Whether to enforce inventory variant existence
        """
        if not isinstance(stock_data, dict):
            raise serializers.ValidationError({stock_type: "Must be a dictionary of size:quantity pairs."})
        
        # OPTIMIZATION: Early exit for empty data
        if not stock_data:
            return
        
        # OPTIMIZATION: Use set operations for faster validation
        invalid_sizes = set(stock_data.keys()) - allowed_variants
        if invalid_sizes:
            raise serializers.ValidationError({
                "invalid_variants": f"Invalid variant(s) {', '.join(invalid_sizes)} found in {stock_type}",
                "allowed_variants": list(allowed_variants),
                "message": f"Please use only valid variant sizes for {stock_type}"
            })
        
        # SECURITY: Validate that variants exist in inventory when inventory validation is enabled
        # This prevents users from updating inventory stock for variants that don't exist
        # However, users can still create sales records with any valid category variants
        if inventory and validate_inventory_variants:
            available_variants = {variant.size for variant in inventory.variants.all()}
            non_existent_variants = set(stock_data.keys()) - available_variants
            
            if non_existent_variants:
                raise serializers.ValidationError({
                    "inventory_variants_missing": f"Variant(s) {', '.join(non_existent_variants)} do not exist in inventory for product '{inventory.code}'",
                    "details": f"These variants cannot be updated in inventory as they don't exist. You can still create sales records with these variants, but inventory stock will not be modified.",
                    "message": f"To update inventory stock, variants must exist in inventory. For sales recording only, all valid category variants are allowed.",
                    "missing_variants": list(non_existent_variants),
                    "available_variants": list(available_variants),
                    "stock_type": stock_type,
                    "action_required": "Add missing variants to inventory if you want to update stock levels"
                })
        
        # OPTIMIZATION: Validate quantities in single loop with early exit
        for size, qty in stock_data.items():
            if not isinstance(qty, int):
                raise serializers.ValidationError({
                    stock_type: f"Quantity for variant '{size}' must be an integer.",
                    "details": f"Received {type(qty).__name__}: {qty}"
                })
            if qty < 0:
                raise serializers.ValidationError({
                    stock_type: f"Quantity for variant '{size}' cannot be negative.",
                    "details": f"Received: {qty}"
                })
    
    def _get_variant_update_summary(self, inventory, stock_data, allowed_variants):
        """
        SECURITY: Provide summary of which variants were updated vs. just recorded
        Helps users understand what happened with their sales data
        """
        if not inventory or not stock_data:
            return {}
        
        available_variants = {variant.size for variant in inventory.variants.all()}
        updated_variants = []
        recorded_only_variants = []
        
        for size in stock_data.keys():
            if size in allowed_variants:
                if size in available_variants:
                    updated_variants.append(size)
                else:
                    recorded_only_variants.append(size)
        
        return {
            "inventory_updated": updated_variants,
            "sales_recorded_only": recorded_only_variants,
            "message": f"Updated inventory for {len(updated_variants)} variants, recorded sales for {len(recorded_only_variants)} variants not in inventory"
        }
    



    


    def _calculate_stock_data(self, inventory, received, withdrawn, allowed_variants):
        """
        OPTIMIZATION: Calculate stock data efficiently with reduced memory allocations
        Handles variants that may not exist in inventory gracefully
        """
        # OPTIMIZATION: Use set operations for faster variant filtering
        fresh_opening_stock_raw = self._filter_allowed_variants(inventory, allowed_variants)

        # OPTIMIZATION: Pre-allocate dictionaries with known size for better performance
        opening_stock = {}
        closing_stock = {}
        
        # OPTIMIZATION: Use dict comprehension for faster initialization
        for size in allowed_variants:
            # For variants not in inventory, use 0 as opening stock
            opening_qty = fresh_opening_stock_raw.get(size, 0)
            opening_stock[size] = opening_qty
            
            # OPTIMIZATION: Calculate closing stock in single operation
            # Variants not in inventory will have 0 opening stock but can still be recorded in sales
            closing_stock[size] = opening_qty + received.get(size, 0) - withdrawn.get(size, 0)

        return opening_stock, closing_stock
    



    def _filter_allowed_variants(self, inventory, allowed_variants):
        """OPTIMIZATION: Filter variants efficiently using set operations"""
        return {
            v.size: v.stock
            for v in inventory.variants.all()
            if v.size in allowed_variants
        }
    



    def _validate_stock_levels(self, closing_stock):
        """OPTIMIZATION: Validate stock levels efficiently"""
        # ✅ Negative stock validation
        negative = [s for s, val in closing_stock.items() if val < 0]
        if negative:
            raise serializers.ValidationError(
                {"closing_stock_error": f"Negative closing stock for: {', '.join(negative)}"}
            )
    


    def _validate_missing_variants(self, received_stock, withdrawn_stock, allowed_variants):
        """OPTIMIZATION: Validate missing variants efficiently using set operations with improved error messages"""
        # OPTIMIZATION: Use set operations for faster validation
        combined_keys = set(received_stock.keys()).union(withdrawn_stock.keys())
        missing_variants = allowed_variants - combined_keys
        if missing_variants:
            raise serializers.ValidationError({
                "missing_variants": f"The following variants must be included: {', '.join(missing_variants)}",
                "details": f"Missing variants: {list(missing_variants)}",
                "message": "All variants for this product category must be included in your stock data.",
                "required_variants": list(allowed_variants),
                "provided_variants": list(combined_keys)
            })
    


    def _calculate_withdrawn_total_from_context(self, obj, context):
        """OPTIMIZATION: Calculate withdrawn total efficiently using context data"""
        from decimal import Decimal
        
        total = Decimal('0.00')
        
        # OPTIMIZATION: Use optimized variant lookup from context for O(1) access
        if 'variant_lookup' in context and obj.code in context['variant_lookup']:
            # Use pre-calculated variant lookup for maximum performance
            variant_lookup = context['variant_lookup'][obj.code]
            for size, qty in obj.withdrawn_stock.items():
                variant = variant_lookup.get(size)
                if variant:
                    total += variant.price * Decimal(qty)
        
        return total

    def _calculate_withdrawn_total_from_inventory(self, obj, inventory):
        """OPTIMIZATION: Calculate withdrawn total efficiently using inventory data"""
        from decimal import Decimal
        
        total = Decimal('0.00')
        
        # OPTIMIZATION: Use cached variants to avoid additional queries
        if hasattr(inventory, '_cached_variants'):
            variants = inventory._cached_variants
        else:
            variants = {variant.size: variant for variant in inventory.variants.all()}
            inventory._cached_variants = variants
        
        for size, qty in obj.withdrawn_stock.items():
            variant = variants.get(size)
            if variant:
                total += variant.price * Decimal(qty)
        
        return total

    def _calculate_withdrawn_total_from_database(self, obj):
        """OPTIMIZATION: Calculate withdrawn total efficiently using database query"""
        from decimal import Decimal
        from Inventory.models import InventoryVariant
        
        total = Decimal('0.00')
        
        try:
            # Use select_related to fetch inventory and variants in one query
            inventory = Inventory.objects.select_related('type', 'flavor').prefetch_related(
                'variants'
            ).get(code=obj.code)
            
            # Cache the result for future use
            self._inventory_cache[obj.code] = inventory
            
            for size, qty in obj.withdrawn_stock.items():
                try:
                    variant = inventory.variants.get(size=size)
                    total += variant.price * Decimal(qty)
                except InventoryVariant.DoesNotExist:
                    continue
        except Inventory.DoesNotExist:
            # Cache the None result to avoid repeated queries
            self._inventory_cache[obj.code] = None
        
        return total
    


    def _get_inventory_for_update(self, code):
        """OPTIMIZATION: Get inventory for update operations with efficient caching"""
        from Inventory.models import Inventory
        
        # OPTIMIZATION: Check context cache first for maximum performance
        context = self.context
        if 'inventory_lookup' in context and code in context['inventory_lookup']:
            return context['inventory_lookup'][code]
        
        # OPTIMIZATION: Check local cache to avoid repeated database queries
        if code not in self._inventory_cache:
            try:
                # OPTIMIZATION: Fetch only what's needed for update operations
                inventory = Inventory.objects.prefetch_related('variants').get(code=code)
                self._inventory_cache[code] = inventory
            except Inventory.DoesNotExist:
                raise serializers.ValidationError("Inventory item with this code does not exist.")
        
        return self._inventory_cache[code]

    def _get_inventory_for_update_optimized(self, code):
        """OPTIMIZATION: Enhanced inventory lookup with better caching strategy and improved error handling"""
        from Inventory.models import Inventory
        
        # OPTIMIZATION: Multi-level caching strategy for maximum performance
        # Level 1: Context cache (prefetched data)
        context = self.context
        if 'inventory_lookup' in context and code in context['inventory_lookup']:
            return context['inventory_lookup'][code]
        
        # Level 2: Local instance cache
        if code not in self._inventory_cache:
            try:
                # OPTIMIZATION: Use optimized query with only necessary fields
                inventory = Inventory.objects.prefetch_related('variants').get(code=code)
                
                # OPTIMIZATION: Cache the result for future use
                self._inventory_cache[code] = inventory
                
                # OPTIMIZATION: Pre-cache variants for faster access
                if hasattr(inventory, '_cached_variants'):
                    inventory._cached_variants = {v.size: v for v in inventory.variants.all()}
                    
            except Inventory.DoesNotExist:
                # OPTIMIZATION: Cache the None result to avoid repeated queries
                self._inventory_cache[code] = None
                # ENHANCED ERROR HANDLING: Provide clearer error message with product name
                product_name = self._get_product_name_for_code(code)
                raise serializers.ValidationError({
                    "inventory_not_found": f"Product '{product_name}' does not exist in inventory. Please verify the product code and try again."
                })
        
        return self._inventory_cache[code]

    def _calculate_closing_stock_for_update(self, opening_stock, received, withdrawn, allowed_variants):
        """OPTIMIZATION: Calculate closing stock efficiently for update operations"""
        # OPTIMIZATION: Pre-allocate dictionary with known size for better performance
        closing_stock = {}
        
        # OPTIMIZATION: Use direct dictionary operations for maximum performance
        for size in allowed_variants:
            closing_stock[size] = (
                opening_stock.get(size, 0) + 
                received.get(size, 0) - 
                withdrawn.get(size, 0)
            )
        
        return closing_stock

    def _update_instance_fields(self, instance, validated_data, category, code, received, withdrawn, closing_stock):
        """OPTIMIZATION: Update instance fields efficiently"""
        # OPTIMIZATION: Update only necessary fields to reduce overhead
        instance.category = category
        instance.code = code
        instance.product = validated_data.get('product', instance.product)
        # Keep the original opening_stock - don't update it (business logic preserved)
        instance.received_stock = received
        instance.withdrawn_stock = withdrawn
        instance.closing_stock = closing_stock
        instance.last_updated_by = self.context['request'].user

    def _update_instance_fields_optimized(self, instance, validated_data, category, code, received, withdrawn, closing_stock):
        """OPTIMIZATION: Enhanced field updates with better performance"""
        # OPTIMIZATION: Use optimized field change detection
        fields_to_update = self._detect_field_changes(instance, validated_data, category, code, received, withdrawn, closing_stock)
        
        # OPTIMIZATION: Use update_fields for better performance if available
        if hasattr(instance, 'update_fields'):
            instance.update_fields = fields_to_update
        
        # OPTIMIZATION: Save with optimized field tracking
        instance.save(update_fields=fields_to_update if fields_to_update else None)
    


    def _bulk_update_variants_optimized(self, inventory, closing_stock, allowed_variants):
        """OPTIMIZATION: Enhanced bulk update variants for update operations"""
        from Inventory.models import InventoryVariant
        
        # OPTIMIZATION: Use optimized variant filtering
        variants_to_update = self._filter_variants_for_update(inventory, allowed_variants)
        
        # OPTIMIZATION: Update stock values efficiently
        for variant in variants_to_update:
            variant.stock = closing_stock[variant.size]
        
        # OPTIMIZATION: Use bulk_update for maximum performance with optimized batch size
        if variants_to_update:
            InventoryVariant.objects.bulk_update(variants_to_update, ['stock'], batch_size=100)
        
        return variants_to_update
    


    def _optimize_update_validation(self, validated_data, instance):
        """OPTIMIZATION: Optimize validation process for update operations with enhanced error handling"""
        # OPTIMIZATION: Early validation of required fields
        code = validated_data.get('code', instance.code)
        category = validated_data.get('category', instance.category)
        new_date = validated_data.get('date', instance.date)
        
        # ENHANCED ERROR HANDLING: Check if product record exists for the selected date
        if code != instance.code or new_date != instance.date:
            # If code or date is being changed, validate that the new combination exists
            try:
                from .models import ItemSales
                # Check if a sales record exists for the new date and code combination
                existing_record = ItemSales.objects.filter(date=new_date, code=code).first()
                if not existing_record:
                    # Get product name for user-friendly error message
                    product_name = self._get_product_name_for_code(code)
                    raise serializers.ValidationError({
                        "product_not_found": f"Product record for '{product_name}' does not exist on the selected date ({new_date})."
                    })
            except Exception as e:
                # If it's already a ValidationError, re-raise it
                if isinstance(e, serializers.ValidationError):
                    raise
                # Otherwise, wrap it in a ValidationError with a clear message
                raise serializers.ValidationError({
                    "validation_error": f"Failed to validate product existence: {str(e)}"
                })
        
        # OPTIMIZATION: Use pre-computed rules for faster access
        allowed_variants = self._category_variant_rules[category]
        
        # OPTIMIZATION: Validate stock data efficiently
        received_stock = validated_data.get('received_stock', {})
        withdrawn_stock = validated_data.get('withdrawn_stock', {})
        
        # OPTIMIZATION: Validate only if stock data is provided using enhanced validation
        # Note: Enhanced inventory existence validation happens in create/update methods
        if received_stock:
            self._validate_stock_data(received_stock, "received_stock", allowed_variants)
        
        if withdrawn_stock:
            self._validate_stock_data(withdrawn_stock, "withdrawn_stock", allowed_variants)
        
        return code, category, allowed_variants, received_stock, withdrawn_stock
    


    def _validate_stock_levels_optimized(self, closing_stock):
        """OPTIMIZATION: Enhanced stock level validation with early exit conditions and improved error messages"""
        # OPTIMIZATION: Use list comprehension with early exit for better performance
        negative = [s for s, val in closing_stock.items() if val < 0]
        
        # OPTIMIZATION: Early exit if no negative values
        if negative:
            raise serializers.ValidationError({
                "closing_stock_error": f"Negative closing stock detected for variants: {', '.join(negative)}",
                "details": f"Variants with negative stock: {negative}",
                "message": "Closing stock cannot be negative. Please check your received and withdrawn quantities.",
                "affected_variants": negative
            })
    


    def _filter_variants_for_update(self, inventory, allowed_variants):
        """OPTIMIZATION: Filter variants efficiently for update operations"""
        # OPTIMIZATION: Use set operations for faster filtering
        allowed_variants_set = set(allowed_variants)
        
        # OPTIMIZATION: Use cached variants if available
        if hasattr(inventory, '_cached_variants'):
            variants = inventory._cached_variants
            # OPTIMIZATION: Filter variants efficiently using cached data
            return [
                variants[size] for size in allowed_variants_set
                if size in variants
            ]
        else:
            # OPTIMIZATION: Fallback to database query with efficient filtering
            return [
                variant for variant in inventory.variants.all()
                if variant.size in allowed_variants_set
            ]
    


    def _detect_field_changes(self, instance, validated_data, category, code, received, withdrawn, closing_stock):
        """OPTIMIZATION: Detect field changes efficiently for update operations"""
        fields_to_update = []
        
        # OPTIMIZATION: Only update fields that have changed
        if instance.category != category:
            instance.category = category
            fields_to_update.append('category')
        
        if instance.code != code:
            instance.code = code
            fields_to_update.append('code')
        
        new_product = validated_data.get('product', instance.product)
        if instance.product != new_product:
            instance.product = new_product
            fields_to_update.append('product')
        
        # OPTIMIZATION: Update stock data efficiently
        if instance.received_stock != received:
            instance.received_stock = received
            fields_to_update.append('received_stock')
        
        if instance.withdrawn_stock != withdrawn:
            instance.withdrawn_stock = withdrawn
            fields_to_update.append('withdrawn_stock')
        
        if instance.closing_stock != closing_stock:
            instance.closing_stock = closing_stock
            fields_to_update.append('closing_stock')
        
        # OPTIMIZATION: Always update audit fields
        instance.last_updated_by = self.context['request'].user
        fields_to_update.append('last_updated_by')
        
        return fields_to_update
    


    def _invalidate_cache_optimized(self):
        """OPTIMIZATION: Optimize cache invalidation for update operations"""
        from django.core.cache import cache
        
        # OPTIMIZATION: Clear date-specific sales cache instead of generic cache
        # Clear cache for the specific date if available
        if hasattr(self.instance, 'date') and self.instance.date:
            cache.delete(f'sales_daily_summary_cache_{self.instance.date.isoformat()}')
        # Also clear today's cache as a fallback
        from datetime import date
        today = date.today()
        cache.delete(f'sales_daily_summary_cache_{today.isoformat()}')
        cache.delete('sales_inventory_cache')
        
        # OPTIMIZATION: Clear local caches to prevent stale data
        self._inventory_cache.clear()
        self._representation_cache.clear()
    


    def _perform_optimized_update(self, instance, validated_data):
        """OPTIMIZATION: Perform optimized update with enhanced performance and improved error handling"""
        try:
            # OPTIMIZATION: Use optimized validation method
            code, category, allowed_variants, new_received, new_withdrawn = self._optimize_update_validation(validated_data, instance)
            
            # OPTIMIZATION: Handle partial updates by merging existing data with new data efficiently
            existing_received = instance.received_stock.copy()
            existing_withdrawn = instance.withdrawn_stock.copy()
            
            # OPTIMIZATION: Merge new stock data using optimized method
            received = self._merge_stock_data(existing_received, new_received)
            withdrawn = self._merge_stock_data(existing_withdrawn, new_withdrawn)
        
            # OPTIMIZATION: Use cached inventory if available, otherwise fetch efficiently
            inventory = self._get_inventory_for_update_optimized(code)
            
            # SECURITY: For updates, strictly enforce that variants exist in inventory
            # This prevents unauthorized updates to non-existent variants
            if new_received:
                self._validate_stock_data(new_received, "received_stock", allowed_variants, inventory, validate_inventory_variants=True)
            
            if new_withdrawn:
                self._validate_stock_data(new_withdrawn, "withdrawn_stock", allowed_variants, inventory, validate_inventory_variants=True)
            
            # OPTIMIZATION: Use optimized stock calculation method
            opening_stock = instance.opening_stock.copy()
            closing_stock = self._calculate_closing_stock_for_update(
                opening_stock, received, withdrawn, allowed_variants
            )
        
            # OPTIMIZATION: Use optimized validation method
            self._validate_stock_levels_optimized(closing_stock)
        
            # OPTIMIZATION: Use bulk operations for better performance
            self._bulk_update_variants_optimized(inventory, closing_stock, allowed_variants)
        
            # OPTIMIZATION: Update the instance efficiently
            self._update_instance_fields_optimized(instance, validated_data, category, code, received, withdrawn, closing_stock)
            
            # OPTIMIZATION: Optimize cache invalidation
            self._invalidate_cache_optimized()
            
            return instance
            
        except serializers.ValidationError:
            # Re-raise validation errors as-is to preserve the detailed error messages
            raise
        except Exception as e:
            # ENHANCED ERROR HANDLING: Provide context-aware error messages
            logger.error(f"Update operation failed for sales record {instance.id}: {str(e)}")
            
            # Check if it's a database-related error
            if "does not exist" in str(e).lower():
                raise serializers.ValidationError({
                    "database_error": "The requested record or related data no longer exists. Please refresh and try again."
                })
            elif "unique" in str(e).lower():
                raise serializers.ValidationError({
                    "duplicate_error": "A record with this combination already exists. Please check the date and product code."
                })
            else:
                # Generic error with helpful context
                raise serializers.ValidationError({
                    "update_failed": f"Failed to update the sales record. Error: {str(e)}. Please try again or contact support if the issue persists."
                })
    


    def _check_date_modification_permission(self, requested_date, current_date, user):
        """SECURITY: Check if user has permission to modify records for the requested date"""
        if requested_date == current_date:
            return True  # Always allow modifications for current date
        
        # SECURITY: Comprehensive user validation
        user_role = self._validate_user_role_and_permissions(user, "date modification")
        
        # Only admin and shop_owner users can modify past dates
        if user_role not in ['admin', 'shop_owner']:
            error_message = self._get_permission_error_message(
                user_role, requested_date, current_date, "modify"
            )
            raise serializers.ValidationError(error_message)
        
        # Additional security check: Prevent future dates for all users
        if requested_date > current_date:
            raise serializers.ValidationError(
                f"Cannot create or update records for future dates. "
                f"Requested date: {requested_date}, Current date: {current_date}"
            )
        
        # Log the action for audit purposes
        self._log_security_event(
            user, 
            'past_date_modification', 
            requested_date,
            {'permission_granted': True, 'user_role': user_role}
        )
        
        return True
    


    def _validate_user_role_and_permissions(self, user, operation_type="modify"):
        """SECURITY: Comprehensive validation of user roles and permissions"""
        if not user:
            raise serializers.ValidationError("User authentication required.")
        
        if not user.is_authenticated:
            raise serializers.ValidationError("User must be authenticated.")
        
        if not user.is_active:
            raise serializers.ValidationError("User account must be active.")
        
        if not user.is_verified:
            raise serializers.ValidationError("User account must be verified.")
        
        # Validate role is one of the allowed choices
        valid_roles = ['admin', 'shop_owner', 'manager']
        if user.role not in valid_roles:
            raise serializers.ValidationError(f"Invalid user role: {user.role}")
        
        # Log role-based operations for audit
        logger.info(
            f"User {user.email} (role: {user.role}, verified: {user.is_verified}, active: {user.is_active}) "
            f"performing {operation_type} operation"
        )
        
        return user.role
    


    def _validate_date_change_permission(self, instance, validated_data, user):
        """SECURITY: Validate if user can change the date of an existing record"""
        new_date = validated_data.get('date')
        current_record_date = instance.date
        today = date.today()
        
        # If date is not being changed, no additional validation needed
        if new_date == current_record_date:
            return True
        
        # If changing to today's date, always allow
        if new_date == today:
            return True
        
        # If changing from today to a past date, check permissions
        if current_record_date == today and new_date < today:
            user_role = self._validate_user_role_and_permissions(user, "date change")
            if user_role not in ['admin', 'shop_owner']:
                error_message = self._get_permission_error_message(
                    user_role, new_date, today, "change date to"
                )
                raise serializers.ValidationError(error_message)
        
        # If changing from a past date to another past date, check permissions
        if current_record_date < today and new_date < today:
            user_role = self._validate_user_role_and_permissions(user, "date change")
            if user_role not in ['admin', 'shop_owner']:
                error_message = self._get_permission_error_message(
                    user_role, new_date, today, "change date of"
                )
                raise serializers.ValidationError(error_message)
        
        # If changing to a future date, never allow
        if new_date > today:
            raise serializers.ValidationError(
                f"Cannot change record date to a future date ({new_date}). "
                f"Future dates are not allowed for any user role."
            )
        
        # Log the date change for audit
        self._log_security_event(
            user, 
            'date_change', 
            new_date,
            {
                'old_date': current_record_date.isoformat(),
                'new_date': new_date.isoformat(),
                'permission_granted': True,
                'user_role': user.role
            }
        )
        
        return True
    


    def _get_permission_error_message(self, user_role, requested_date, current_date, operation="modify"):
        """USER EXPERIENCE: Provide clear error messages for permission issues"""
        if user_role == 'manager':
            return (
                f"As a manager, you can only {operation} records for today's date ({current_date}). "
                f"To {operation} records for {requested_date}, you need admin or shop owner privileges. "
                "Please contact your administrator for assistance."
            )
        elif user_role not in ['admin', 'shop_owner']:
            return (
                f"Your current role ({user_role}) does not have permission to {operation} records for {requested_date}. "
                f"Only admin and shop owner users can {operation} past records. "
                "Please contact your administrator for assistance."
            )
        else:
            return (
                f"Permission denied to {operation} records for {requested_date}. "
                "Please contact your administrator for assistance."
            )
    


    def _validate_record_modification_permission(self, instance, user):
        """SECURITY: Validate if user can modify the specific record"""
        if not instance:
            return True  # New record creation
        
        record_date = instance.date
        today = date.today()
        
        # If record is for today, all authenticated users can modify
        if record_date == today:
            return True
        
        # If record is for a past date, only admin and shop_owner can modify
        if record_date < today:
            user_role = self._validate_user_role_and_permissions(user, "modify past record")
            if user_role not in ['admin', 'shop_owner']:
                error_message = self._get_permission_error_message(
                    user_role, record_date, today, "modify"
                )
                raise serializers.ValidationError(
                    f"Cannot modify record for {record_date}. {error_message}"
                )
        
        # If record is for a future date, no one can modify
        if record_date > today:
            raise serializers.ValidationError(
                f"Cannot modify record for future date {record_date}. "
                "Future dates are not allowed for any user role."
            )
        
        return True
    


    def _validate_bulk_operation_permissions(self, sales_data, user):
        """SECURITY: Validate permissions for bulk operations"""
        today = date.today()
        
        for i, item_data in enumerate(sales_data):
            item_date = item_data.get('date')
            if item_date != today:
                # Check if user has permission for past dates
                user_role = self._validate_user_role_and_permissions(user, "bulk operation")
                if user_role not in ['admin', 'shop_owner']:
                    error_message = self._get_permission_error_message(
                        user_role, item_date, today, "create"
                    )
                    raise serializers.ValidationError({
                        f"item_{i}": f"Cannot create record for {item_date}. {error_message}"
                    })
                
                # Prevent future dates
                if item_date > today:
                    raise serializers.ValidationError({
                        f"item_{i}": f"Cannot create record for future date {item_date}. "
                        "Future dates are not allowed for any user role."
                    })
        
        return True
    


    def _log_security_event(self, user, operation, record_date, additional_info=None):
        """SECURITY: Log security events for audit and monitoring"""
        security_info = {
            'user_id': user.id,
            'user_email': user.email,
            'user_role': user.role,
            'operation': operation,
            'record_date': record_date.isoformat() if record_date else None,
            'current_date': date.today().isoformat(),
            'timestamp': timezone.now().isoformat(),
            'additional_info': additional_info or {}
        }
        
        logger.info(f"SECURITY_EVENT: {security_info}")
        
        # For critical operations, also log as warning
        if operation in ['past_date_modification', 'date_change', 'bulk_past_date']:
            logger.warning(f"CRITICAL_SECURITY_EVENT: {security_info}")
        
        return security_info
    


    def _get_product_name_for_code(self, code):
        """Helper method to get product name from inventory code for user-friendly error messages"""
        try:
            from Inventory.models import Inventory
            inventory = Inventory.objects.filter(code=code).first()
            if inventory:
                return inventory.product
            else:
                return f"Product {code}"  # Fallback if inventory not found
        except Exception:
            return f"Product {code}"  # Fallback on any error
    

