
import React, { useState, useRef, useEffect } from 'react';
import { Upload, Layers, Plus, ChevronDown, FileText, Package, Download } from 'lucide-react';

// Premium Header Component
interface PremiumHeaderProps {
  title: string;
  subtitle?: string;
  stats?: {
    totalItems: number;
    totalValue: number;
    totalQuantity: number;
    lowStockItems: number;
  };
  loading?: boolean;
  lastFetchTime?: Date | null;
  isOptimisticUpdate?: boolean;
  onRefresh?: () => void;
  onAddItem?: () => void;
  onBulkImport?: () => void;
  onQuickAddMultiple?: () => void;
  onExportExcel?: () => void;
  exportLoading?: boolean;
}

export const PremiumHeader: React.FC<PremiumHeaderProps> = ({
  title,
  subtitle,
  stats,
  loading = false,
  lastFetchTime,
  isOptimisticUpdate = false,
  onRefresh,
  onAddItem,
  onBulkImport,
  onQuickAddMultiple,
  onExportExcel,
  exportLoading = false
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="bg-gradient-to-r from-white to-gray-50 rounded-2xl border border-gray-100 p-4 mb-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Title Section */}
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
              {title}
            </h1>
          </div>
          
          {subtitle && (
            <p className="text-gray-600 text-lg">{subtitle}</p>
          )}
          
          {/* Status Indicators */}
          <div className="flex items-center gap-4 mt-3">
            {lastFetchTime && !loading && (
              <div className="flex items-center gap-2 text-sm text-green-600">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                Last updated: {lastFetchTime.toLocaleTimeString('en-US', { 
                  hour: 'numeric', 
                  minute: '2-digit', 
                  hour12: true 
                })}
                {isOptimisticUpdate && (
                  <span className="text-blue-600">🔄 Syncing...</span>
                )}
              </div>
            )}
            
            {loading && (
              <div className="flex items-center gap-2 text-sm text-blue-600">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                Loading...
              </div>
            )}
          </div>
        </div>
        
                 {/* Actions */}
         <div className="flex items-center gap-3">
           {onRefresh && (
             <button
               onClick={onRefresh}
               disabled={loading}
               className="flex items-center gap-2 px-4 py-2.5 bg-white text-gray-700 rounded-xl border border-gray-200 hover:bg-gray-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
             >
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
               </svg>
               Refresh
             </button>
           )}
           
                       {/* Export to Excel Button */}
            {onExportExcel && (
              <button
                onClick={onExportExcel}
                disabled={loading || exportLoading}
                className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:from-emerald-700 hover:to-teal-700 transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {exportLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    Export Excel
                  </>
                )}
              </button>
            )}
           
           {/* Unified Add Item Dropdown */}
          {(onAddItem || onQuickAddMultiple || onBulkImport) && (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:via-purple-800 hover:to-indigo-800 font-semibold transition-all duration-200 shadow-lg hover:shadow-xl group"
              >
                <Plus size={18} />
                Add Item
                <ChevronDown 
                  size={16} 
                  className={`transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} 
                />
              </button>
              
              {/* Dropdown Menu */}
              {isDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden z-50 transform opacity-100 scale-100 transition-all duration-200 ease-out origin-top-right">
                  {/* Header */}
                  <div className="bg-gradient-to-r from-purple-50 to-indigo-50 px-4 py-3 border-b border-gray-100">
                    <h3 className="font-semibold text-gray-900">Choose Addition Method</h3>
                    <p className="text-sm text-gray-600 mt-1">Select how you want to add Product</p>
                  </div>
                  
                  {/* Menu Items */}
                  <div className="py-2">
                    {onAddItem && (
                      <button
                        onClick={() => {
                          onAddItem();
                          setIsDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-purple-50 transition-colors duration-150 group"
                      >
                        <div className="p-2 bg-purple-100 rounded-lg group-hover:bg-purple-200 transition-colors">
                          <Plus size={16} className="text-purple-600" />
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">Add Single Product</div>
                          <div className="text-sm text-gray-600">Create one inventory item</div>
                        </div>
                        <div className="text-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                          <ChevronDown size={16} />
                        </div>
                      </button>
                    )}
                    
                    {onQuickAddMultiple && (
                      <button
                        onClick={() => {
                          onQuickAddMultiple();
                          setIsDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-emerald-50 transition-colors duration-150 group"
                      >
                        <div className="p-2 bg-emerald-100 rounded-lg group-hover:bg-emerald-200 transition-colors">
                          <Layers size={16} className="text-emerald-600" />
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">Add Multiple Product</div>
                          <div className="text-sm text-gray-600">Create several items at once</div>
                        </div>
                        <div className="text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                          <ChevronDown size={16} />
                        </div>
                      </button>
                    )}
                    
                    {onBulkImport && (
                      <button
                        onClick={() => {
                          onBulkImport();
                          setIsDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 transition-colors duration-150 group"
                      >
                        <div className="p-2 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition-colors">
                          <Upload size={16} className="text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">Bulk Import</div>
                          <div className="text-sm text-gray-600">Upload CSV/Excel files</div>
                        </div>
                        <div className="text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                          <ChevronDown size={16} />
                        </div>
                      </button>
                    )}
                  </div>
                  
                  {/* Footer */}
                  <div className="bg-gray-50 px-4 py-3 border-t border-gray-100">
                    <p className="text-xs text-gray-500 text-center">
                      Choose the method that best fits your needs
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Items</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalItems}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Value</p>
                <p className="text-2xl font-bold text-gray-900">₹{stats.totalValue.toLocaleString("en-IN")}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-lg">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Stock</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalQuantity}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-lg">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Low Stock</p>
                <p className="text-2xl font-bold text-red-600">{stats.lowStockItems}</p>
              </div>
              <div className="p-3 bg-red-100 rounded-lg">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}; 