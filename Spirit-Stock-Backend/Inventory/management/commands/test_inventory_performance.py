from django.core.management.base import BaseCommand
from django.db import connection
from django.utils import timezone
from Inventory.models import Inventory
from Inventory.serializers import InventorySerializer
import time
import statistics

class Command(BaseCommand):
    help = 'Test inventory API performance with database query analysis'

    def add_arguments(self, parser):
        parser.add_argument(
            '--iterations',
            type=int,
            default=5,
            help='Number of test iterations to run'
        )
        parser.add_argument(
            '--limit',
            type=int,
            default=None,
            help='Limit number of inventory items to test with'
        )

    def handle(self, *args, **options):
        iterations = options['iterations']
        limit = options['limit']
        
        self.stdout.write(
            self.style.SUCCESS(f'Testing inventory performance with {iterations} iterations')
        )
        if limit:
            self.stdout.write(f'Limiting to {limit} inventory items')
        
        self.stdout.write('=' * 60)
        
        # Test the optimized queryset
        response_times = []
        query_counts = []
        
        for i in range(iterations):
            self.stdout.write(f'\nIteration {i + 1}:')
            
            # Reset query count
            connection.queries.clear()
            
            start_time = time.time()
            
            # Get the optimized queryset (same as in the view)
            from django.db.models import Sum, Count, Case, When, F
            
            base_fields = [
                'id', 'code', 'product', 'description', 'category', 'tags', 'brand',
                'image', 'created_date', 'last_updated_date'
            ]
            
            foreign_key_fields = [
                'created_by_id', 'last_updated_by_id', 'type_id', 'flavor_id'
            ]
            
            all_fields = base_fields + foreign_key_fields
            
            queryset = Inventory.objects.select_related(
                'created_by',
                'last_updated_by', 
                'type',
                'flavor'
            ).prefetch_related(
                'variants'
            ).annotate(
                total_stock=Sum('variants__stock'),
                total_value=Sum('variants__value'),
                variant_count=Count('variants'),
                low_stock_count=Count(Case(When(variants__status='low_stock', then=1))),
                out_of_stock_count=Count(Case(When(variants__status='out_of_stock', then=1)))
            ).only(*all_fields).order_by('-created_date')
            
            if limit:
                queryset = queryset[:limit]
            
            # Execute the query
            inventory_items = list(queryset)
            
            # Serialize the data
            serializer = InventorySerializer(inventory_items, many=True)
            serialized_data = serializer.data
            
            end_time = time.time()
            
            response_time = (end_time - start_time) * 1000
            query_count = len(connection.queries)
            
            response_times.append(response_time)
            query_counts.append(query_count)
            
            self.stdout.write(f'  Response Time: {response_time:.2f}ms')
            self.stdout.write(f'  DB Queries: {query_count}')
            self.stdout.write(f'  Items Processed: {len(inventory_items)}')
            self.stdout.write(f'  Serialized Items: {len(serialized_data)}')
            
            # Show slow queries if any
            slow_queries = [q for q in connection.queries if float(q['time']) > 0.1]
            if slow_queries:
                self.stdout.write(f'  Slow Queries (>100ms): {len(slow_queries)}')
                for query in slow_queries:
                    self.stdout.write(f'    - {query["time"]}s: {query["sql"][:100]}...')
        
        # Calculate and display statistics
        self.stdout.write('\n' + '=' * 60)
        self.stdout.write('PERFORMANCE SUMMARY')
        self.stdout.write('=' * 60)
        
        if response_times:
            avg_time = statistics.mean(response_times)
            median_time = statistics.median(response_times)
            min_time = min(response_times)
            max_time = max(response_times)
            
            self.stdout.write(f'Average Response Time: {avg_time:.2f}ms')
            self.stdout.write(f'Median Response Time: {median_time:.2f}ms')
            self.stdout.write(f'Min Response Time: {min_time:.2f}ms')
            self.stdout.write(f'Max Response Time: {max_time:.2f}ms')
            
            if query_counts:
                avg_queries = statistics.mean(query_counts)
                min_queries = min(query_counts)
                max_queries = max(query_counts)
                
                self.stdout.write(f'Average DB Queries: {avg_queries:.1f}')
                self.stdout.write(f'Min DB Queries: {min_queries}')
                self.stdout.write(f'Max DB Queries: {max_queries}')
            
            # Performance assessment
            self.stdout.write('\nPERFORMANCE ASSESSMENT:')
            if avg_time < 100:
                self.stdout.write(self.style.SUCCESS('✅ EXCELLENT: Response time under 100ms'))
            elif avg_time < 200:
                self.stdout.write(self.style.SUCCESS('✅ GOOD: Response time under 200ms'))
            elif avg_time < 500:
                self.stdout.write(self.style.WARNING('⚠️  ACCEPTABLE: Response time under 500ms'))
            elif avg_time < 1000:
                self.stdout.write(self.style.WARNING('⚠️  SLOW: Response time under 1 second'))
            else:
                self.stdout.write(self.style.ERROR('❌ VERY SLOW: Response time over 1 second'))
            
            # Compare with original 3.81 seconds
            original_time = 3810  # 3.81 seconds in milliseconds
            improvement = ((original_time - avg_time) / original_time) * 100
            self.stdout.write(f'📈 Performance Improvement: {improvement:.1f}% faster than original 3.81s')
            
            if improvement > 0:
                self.stdout.write(self.style.SUCCESS(f'🎉 SUCCESS: {improvement:.1f}% performance improvement achieved!'))
            else:
                self.stdout.write(self.style.ERROR('❌ REGRESSION: Performance has decreased'))
        
        self.stdout.write('\n' + '=' * 60)
