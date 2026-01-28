import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';

interface VirtualizedTableProps<T> {
  items: T[];
  height: number;
  rowHeight: number;
  renderRow: (item: T, index: number) => React.ReactNode;
  renderHeader?: () => React.ReactNode;
  overscan?: number;
  className?: string;
  onScroll?: (scrollTop: number) => void;
}

export function VirtualizedTable<T>({
  items,
  height,
  rowHeight,
  renderRow,
  renderHeader,
  overscan = 5,
  className = '',
  onScroll
}: VirtualizedTableProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Calculate visible range
  const visibleRange = useMemo(() => {
    const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const endIndex = Math.min(
      items.length - 1,
      Math.ceil((scrollTop + height) / rowHeight) + overscan
    );
    return { startIndex, endIndex };
  }, [scrollTop, height, rowHeight, items.length, overscan]);

  // Calculate total height
  const totalHeight = useMemo(() => {
    return items.length * rowHeight;
  }, [items.length, rowHeight]);

  // Get visible items
  const visibleItems = useMemo(() => {
    const { startIndex, endIndex } = visibleRange;
    return items.slice(startIndex, endIndex + 1).map((item, index) => ({
      item,
      index: startIndex + index
    }));
  }, [items, visibleRange]);

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const newScrollTop = e.currentTarget.scrollTop;
    setScrollTop(newScrollTop);
    onScroll?.(newScrollTop);
  }, [onScroll]);

  // Auto-scroll to top when items change
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
      setScrollTop(0);
    }
  }, [items.length]);

  return (
    <div
      ref={containerRef}
      className={`overflow-auto ${className}`}
      style={{ height }}
      onScroll={handleScroll}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        {renderHeader && (
          <div style={{ position: 'sticky', top: 0, zIndex: 10 }}>
            {renderHeader()}
          </div>
        )}
        {visibleItems.map(({ item, index }) => (
          <div
            key={index}
            style={{
              position: 'absolute',
              top: index * rowHeight,
              height: rowHeight,
              width: '100%'
            }}
          >
            {renderRow(item, index)}
          </div>
        ))}
      </div>
    </div>
  );
}

// Optimized table row component
interface OptimizedTableRowProps {
  item: any;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onEdit: () => void;
  onDelete: () => void;
  getProductTotals: (variants: any[]) => { totalQuantity: number; totalValue: number };
  hasLowStockVariants: (variants: any[]) => boolean;
}

export const OptimizedTableRow = React.memo<OptimizedTableRowProps>(({
  item,
  index,
  isExpanded,
  onToggleExpand,
  onEdit,
  onDelete,
  getProductTotals,
  hasLowStockVariants
}) => {
  const { totalQuantity, totalValue } = getProductTotals(item.variants);
  const isLowStock = hasLowStockVariants(item.variants);

  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-6 py-4">
        <div className="flex items-center">
          <img
            src={item.image}
            alt={item.name}
            className="h-12 w-12 rounded-lg object-cover mr-4 shadow-sm"
            loading="lazy"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                "https://images.pexels.com/photos/602750/pexels-photo-602750.jpeg?auto=compress&cs=tinysrgb&w=80&h=80&fit=crop";
            }}
          />
          <div>
            <div className="font-semibold text-gray-900 text-sm">
              {item.name}
            </div>
            <div className="text-sm text-gray-500 mt-1">
              {item.type} • {item.flavour}
            </div>
          </div>
        </div>
      </td>
      <td className="px-6 py-4 text-center">
        <span className="inline-flex px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
          {item.category}
        </span>
      </td>
      <td className="px-6 py-4 text-sm font-medium text-gray-900">
        {item.brand}
      </td>
      <td className="px-6 py-4">
        <div className="flex flex-wrap gap-1">
          {item.tags.map((tag: string, tagIndex: number) => (
            <span
              key={tagIndex}
              className="inline-flex px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded-full"
            >
              {tag}
            </span>
          ))}
        </div>
      </td>
      <td className="px-6 py-4 text-center">
        <span
          className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
            isLowStock
              ? "bg-red-100 text-red-800"
              : "bg-green-100 text-green-800"
          }`}
        >
          {totalQuantity} units
        </span>
      </td>
      <td className="px-6 py-4 text-right text-sm font-semibold text-gray-900">
        ₹{totalValue.toLocaleString("en-IN")}
      </td>
      <td className="px-6 py-4 text-center">
        <div className="flex items-center justify-center gap-1">
          <button
            onClick={onEdit}
            className="p-2 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors"
            title="Edit product"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={onDelete}
            className="p-2 hover:bg-red-100 text-red-600 rounded-lg transition-colors"
            title="Delete product"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
          <button
            onClick={onToggleExpand}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            title="View variants"
          >
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={isExpanded ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
            </svg>
          </button>
        </div>
      </td>
    </tr>
  );
});

OptimizedTableRow.displayName = 'OptimizedTableRow'; 