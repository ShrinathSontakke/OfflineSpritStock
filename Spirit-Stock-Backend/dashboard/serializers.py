from rest_framework import serializers
from decimal import Decimal

class QuickActionsSerializer(serializers.Serializer):
    # Core Dashboard Metrics
    core_metrics = serializers.DictField()
    
    # Time Period Information
    time_period = serializers.DictField()

class RevenueChartSerializer(serializers.Serializer):
    # Period type
    period = serializers.CharField()
    
    # Data array
    data = serializers.ListField(
        child=serializers.DictField()
    )
    
    # Metadata
    metadata = serializers.DictField()

class SalesTrendSerializer(serializers.Serializer):
    # Period type
    period = serializers.CharField()
    
    # Data array for stacked bars
    data = serializers.ListField(
        child=serializers.DictField()
    )
    
    # Categories for stacked bars
    categories = serializers.ListField(
        child=serializers.CharField()
    )
    
    # Metadata
    metadata = serializers.DictField()

class InventoryDistributionSerializer(serializers.Serializer):
    # Inventory summary metrics
    inventory_summary = serializers.DictField()
    
    # Category distribution for horizontal segmented bar
    category_distribution = serializers.DictField()
    
    # Type distribution for detailed analytics
    type_distribution = serializers.DictField()
    
    # Stock insights for insight tiles
    stock_insights = serializers.DictField()
    
    # Metadata
    metadata = serializers.DictField()
