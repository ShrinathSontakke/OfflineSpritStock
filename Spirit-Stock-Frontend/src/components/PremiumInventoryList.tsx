import React from 'react';
import { Edit2, Trash2, ChevronDown, ChevronUp, Package, TrendingUp, AlertTriangle, Beer, Zap, Droplets, FlaskConical, Info, BarChart3 } from 'lucide-react';
import { Liquor, LiquorVariant } from '../types';

// Category Icon Component
interface CategoryIconProps {
  item: Liquor;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const CategoryIcon: React.FC<CategoryIconProps> = ({ item, size = 'md', className = '' }) => {
  const sizeClasses = {
    sm: 'h-6 w-6',
    md: 'h-12 w-12',
    lg: 'h-16 w-16'
  };

  const getCategoryIcon = (item: Liquor) => {
    const { category } = item;
    const lowerCategory = category.toLowerCase();
    
    // Country Liquor (Local/Regional spirits) - Traditional bottle
    if (lowerCategory.includes('country') || lowerCategory.includes('desi') || lowerCategory.includes('local')) {
      return <Package className="w-full h-full" />;
    }
    
    // Liquor (Premium/International spirits) - Elegant bottle
    if (lowerCategory.includes('liquor') || lowerCategory.includes('spirit')) {
      return <FlaskConical className="w-full h-full" />;
    }
    
    // Beer - Beer bottle/mug
    if (lowerCategory.includes('beer')) {
      return <Beer className="w-full h-full" />;
    }
    
    // Default fallback
    return <Package className="w-full h-full" />;
  };

  const getCategoryColors = (item: Liquor) => {
    const { category } = item;
    const lowerCategory = category.toLowerCase();
    
    // Country Liquor (Local/Regional spirits) - Fiery theme
    if (lowerCategory.includes('country') || lowerCategory.includes('desi') || lowerCategory.includes('local')) {
      return 'bg-gradient-to-br from-red-500 via-red-600 to-orange-600 text-red-50 shadow-lg shadow-red-500/25';
    }
    
    // Liquor (Premium/International spirits) - Gold/Premium theme
    if (lowerCategory.includes('liquor') || lowerCategory.includes('spirit')) {
      return 'bg-gradient-to-br from-amber-500 via-yellow-500 to-orange-500 text-amber-50 shadow-lg shadow-amber-500/25';
    }
    
    // Beer - Rich amber theme
    if (lowerCategory.includes('beer')) {
      return 'bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-500 text-orange-50 shadow-lg shadow-orange-500/25';
    }
    
    // Default fallback
    return 'bg-gradient-to-br from-gray-500 via-gray-600 to-gray-700 text-gray-50 shadow-lg shadow-gray-500/25';
  };

  return (
    <div className={`${sizeClasses[size]} ${className} rounded-2xl shadow-lg flex items-center justify-center ${getCategoryColors(item)} transition-all duration-300 hover:shadow-xl hover:scale-105 transform`}>
      {getCategoryIcon(item)}
    </div>
  );
};

// Premium Table View Component
interface PremiumTableProps {
  items: Liquor[];
  expandedProducts: Record<string, boolean>;
  onToggleExpand: (id: string) => void;
  onEdit: (item: Liquor) => void;
  onDelete: (item: Liquor) => void;
  getProductTotals: (variants: LiquorVariant[]) => { totalQuantity: number; totalValue: number };
  hasLowStockVariants: (variants: LiquorVariant[]) => boolean;
}

export const PremiumTable: React.FC<PremiumTableProps> = ({
  items,
  expandedProducts,
  onToggleExpand,
  onEdit,
  onDelete,
  getProductTotals,
  hasLowStockVariants
}) => {
  return (
    <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
      {/* Enhanced Header */}
      <div className="bg-gradient-to-r from-gray-50 via-white to-gray-50 px-8 py-6 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-r from-purple-100 to-indigo-100 rounded-2xl">
              <Package className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Inventory Overview</h2>
              <p className="text-sm text-gray-600 mt-1">Manage your product catalog and stock levels</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <BarChart3 size={16} />
            <span>{items.length} products</span>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gradient-to-r from-gray-50 to-gray-100/50 border-b border-gray-200">
              <th className="px-8 py-5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                Product Details
              </th>
              <th className="px-6 py-5 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">
                Category
              </th>
              <th className="px-6 py-5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                Brand & Tags
              </th>
              <th className="px-6 py-5 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">
                Stock Status
              </th>
              <th className="px-6 py-5 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">
                Total Value
              </th>
              <th className="px-6 py-5 text-center text-xs font-bold text-gray-700 uppercase tracking-wider w-36">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((item) => {
              const { totalQuantity, totalValue } = getProductTotals(item.variants);
              const isLowStock = hasLowStockVariants(item.variants);
              const isExpanded = expandedProducts[item.id];

              return (
                <React.Fragment key={item.id}>
                  {/* Main Product Row */}
                  <tr className="hover:bg-gradient-to-r hover:from-gray-50 hover:to-white transition-all duration-300 group">
                    <td className="px-8 py-6">
                      <div className="flex items-center">
                        <div className="relative">
                          <CategoryIcon
                            item={item}
                            size="md"
                            className="rounded-2xl shadow-lg"
                          />
                          {isLowStock && (
                            <div className="absolute -top-2 -right-2 bg-gradient-to-r from-red-500 to-red-600 text-white text-xs px-2 py-1 rounded-full z-10 shadow-lg animate-pulse">
                              <AlertTriangle size={10} className="inline mr-1" />
                              Low
                            </div>
                          )}
                        </div>
                        <div className="ml-5">
                          <div className="font-bold text-gray-900 text-base group-hover:text-purple-700 transition-colors duration-200">
                            {item.name}
                          </div>
                          <div className="text-sm text-gray-600 mt-2 flex items-center gap-3">
                            <span className="flex items-center gap-1">
                              <Zap size={14} className="text-amber-500" />
                              {item.type}
                            </span>
                            <span className="flex items-center gap-1">
                              <Droplets size={14} className="text-blue-500" />
                              {item.flavour}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-6 text-center">
                      <span className="inline-flex px-4 py-2 text-sm font-semibold bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 rounded-xl border border-blue-200 shadow-sm">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-6 py-6">
                      <div className="space-y-3">
                        <div className="font-semibold text-gray-900 text-sm">
                          {item.brand}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.tags.slice(0, 3).map((tag, index) => (
                            <span
                              key={index}
                              className="inline-flex px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-purple-50 to-pink-50 text-purple-700 rounded-full border border-purple-200 shadow-sm"
                            >
                              {tag}
                            </span>
                          ))}
                          {item.tags.length > 3 && (
                            <span className="inline-flex px-3 py-1.5 text-xs font-medium bg-gray-100 text-gray-600 rounded-full shadow-sm">
                              +{item.tags.length - 3}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-6 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <span
                          className={`inline-flex items-center px-4 py-2 text-sm font-bold rounded-xl border-2 transition-all duration-200 ${
                            isLowStock
                              ? "bg-red-50 text-red-800 border-red-300 shadow-sm shadow-red-200"
                              : "bg-green-50 text-green-800 border-green-300 shadow-sm shadow-green-200"
                          }`}
                        >
                          <Package size={14} className="mr-2" />
                          {totalQuantity} units
                        </span>
                        {isLowStock && (
                          <div className="text-xs text-red-600 font-medium flex items-center gap-1">
                            <AlertTriangle size={12} />
                            Low Stock Alert
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-6 text-right">
                      <div className="text-lg font-bold text-gray-900">
                        ₹{totalValue.toLocaleString("en-IN")}
                      </div>
                      <div className="text-sm text-gray-500 flex items-center justify-end gap-1 mt-1">
                        <BarChart3 size={14} />
                        {item.variants.length} variants
                      </div>
                    </td>
                    <td className="px-6 py-6 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => onEdit(item)}
                          className="p-2.5 hover:bg-blue-50 text-blue-600 rounded-xl transition-all duration-200 hover:shadow-md hover:scale-105 transform"
                          title="Edit product"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => onDelete(item)}
                          className="p-2.5 hover:bg-red-50 text-red-600 rounded-xl transition-all duration-200 hover:shadow-md hover:scale-105 transform"
                          title="Delete product"
                        >
                          <Trash2 size={18} />
                        </button>
                        <button
                          onClick={() => onToggleExpand(item.id)}
                          className={`p-2.5 rounded-xl transition-all duration-200 hover:shadow-md hover:scale-105 transform ${
                            isExpanded 
                              ? 'bg-purple-50 text-purple-600 hover:bg-purple-100' 
                              : 'hover:bg-gray-50 text-gray-600'
                          }`}
                          title={isExpanded ? "Hide details" : "View details"}
                        >
                          {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* Expanded Details Row */}
                  {isExpanded && (
                    <tr className="bg-gradient-to-r from-gray-50/50 to-white">
                      <td colSpan={6} className="px-8 py-8">
                        <div className="ml-20 pl-8 border-l-4 border-gradient-to-b from-purple-400 to-indigo-400 bg-gradient-to-r from-purple-50/30 to-indigo-50/30 rounded-r-2xl p-6">
                          <div className="flex items-center gap-3 mb-6">
                            <div className="p-2 bg-gradient-to-r from-purple-100 to-indigo-100 rounded-xl">
                              <Info className="h-5 w-5 text-purple-600" />
                            </div>
                            <h4 className="font-bold text-gray-900 text-lg">Product Details & Variants</h4>
                          </div>
                          
                          {/* Product Description */}
                          {item.description && (
                            <div className="mb-8 p-5 bg-white rounded-2xl border border-gray-200 shadow-lg">
                              <h5 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                <Package size={16} className="text-purple-600" />
                                Product Description
                              </h5>
                              <p className="text-gray-600 text-sm leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          )}
                          
                          {/* Variants Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                            {item.variants.map((variant, index) => {
                              const isVariantLowStock = variant.quantity <= variant.threshold;
                              
                              return (
                                <div
                                  key={index}
                                  className="bg-white p-5 rounded-2xl border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
                                >
                                  <div className="flex justify-between items-start mb-4">
                                    <div>
                                      <span className="font-bold text-gray-900 text-xl">
                                        {variant.size}
                                      </span>
                                      <div className="text-sm text-gray-500 mt-2">
                                        ₹{variant.price.toLocaleString("en-IN")} per unit
                                      </div>
                                    </div>
                                    <span
                                      className={`px-3 py-1.5 text-xs font-bold rounded-full border-2 transition-all duration-200 ${
                                        isVariantLowStock
                                          ? "bg-red-50 text-red-800 border-red-300 shadow-sm"
                                          : "bg-green-50 text-green-800 border-green-300 shadow-sm"
                                      }`}
                                    >
                                      {variant.quantity} in stock
                                    </span>
                                  </div>
                                  <div className="text-base font-bold text-purple-600 mb-3">
                                    Total Value: ₹{(variant.quantity * variant.price).toLocaleString("en-IN")}
                                  </div>
                                  <div className="text-xs text-gray-500 flex items-center gap-2">
                                    <TrendingUp size={12} />
                                    Threshold: {variant.threshold} units
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}; 