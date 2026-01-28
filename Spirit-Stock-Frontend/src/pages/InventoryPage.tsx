import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Search, Filter, Plus, ChevronDown, Package, AlertTriangle, Trash2, Loader2, RefreshCw, ChevronLeft, ChevronRight, X } from "lucide-react";
import { AddItemModal } from "../components/AddItemModal";
import { Liquor, LiquorVariant } from "../types";
import { BulkImportModal } from "../components/BulkImportModal";
import { MultiItemForm } from "../components/MultiItemForm";
import { deleteInventoryItem } from "../utils/api";
import { retryWithBackoff } from "../utils/performance";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { PremiumTable } from "../components/PremiumInventoryList";
import { PremiumHeader } from "../components/ViewToggle";

// Note: Removed unused debounce utility function

// FilterDropdown Component
interface FilterDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
  icon: React.ReactNode;
  className?: string;
}

const FilterDropdown: React.FC<FilterDropdownProps> = ({
  value,
  onChange,
  options,
  placeholder,
  icon,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const selectedOption = options.find(option => option === value);
  const filteredOptions = options.filter(option =>
    option.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchTerm('');
    setHighlightedIndex(-1);
  };

  const handleToggle = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setSearchTerm('');
      setHighlightedIndex(-1);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => 
          prev < filteredOptions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => 
          prev > 0 ? prev - 1 : filteredOptions.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          handleSelect(filteredOptions[highlightedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSearchTerm('');
        setHighlightedIndex(-1);
        break;
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className="w-full pl-10 pr-10 py-2.5 border-2 rounded-xl bg-white/90 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 text-left border-gray-200 hover:border-gray-300 cursor-pointer group"
      >
        <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10">
          <div className="text-gray-400 group-hover:text-purple-500 transition-colors">
            {icon}
          </div>
        </div>
        
        <span className={`block truncate ${selectedOption ? 'text-gray-900' : 'text-gray-500'}`}>
          {selectedOption || placeholder}
        </span>
        
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
          <ChevronDown 
            size={16} 
            className={`text-gray-400 transition-all duration-200 ${isOpen ? 'rotate-180 text-purple-500' : ''}`} 
          />
        </div>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border-2 border-gray-200 rounded-xl shadow-2xl backdrop-blur-sm max-h-60 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-200">
          {/* Search Input */}
          {options.length > 5 && (
            <div className="p-3 border-b border-gray-100">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder={`Search ${options.length} options...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  autoFocus
                />
              </div>
              {searchTerm && (
                <div className="mt-2 text-xs text-gray-500">
                  {filteredOptions.length} of {options.length} options
                </div>
              )}
            </div>
          )}

          {/* Options List */}
          <div className="max-h-48 overflow-y-auto">
            {filteredOptions.length === 0 ? (
              <div className="p-4 text-center text-gray-500">
                <span className="text-sm">
                  {searchTerm ? 'No options match your search' : 'No options available'}
                </span>
              </div>
             ) : (
               filteredOptions.map((option, index) => (
                 <button
                   key={option}
                   type="button"
                   onClick={() => handleSelect(option)}
                   onMouseEnter={() => setHighlightedIndex(index)}
                   className={`w-full px-4 py-3 text-left transition-colors duration-150 flex items-center justify-between group ${
                     value === option 
                       ? 'bg-purple-100 text-purple-900' 
                       : highlightedIndex === index
                       ? 'bg-purple-50 text-purple-900'
                       : 'text-gray-700 hover:bg-purple-50'
                   }`}
                 >
                   <div className="flex-1">
                     <div className="font-medium">{option}</div>
                   </div>
                   {value === option && (
                     <div className="w-4 h-4 bg-purple-600 rounded-full flex items-center justify-center">
                       <div className="w-2 h-2 bg-white rounded-full"></div>
                     </div>
                   )}
                 </button>
               ))
             )}
          </div>
        </div>
      )}

      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

// Enhanced cache with better invalidation strategy, compression, and performance optimizations
const inventoryCache = {
  data: null as Liquor[] | null,
  timestamp: 0,
  ttl: 15 * 60 * 1000, // Increased to 15 minutes for better performance
  lastModified: 0, // Track last modification time
  compressed: false, // Track if data is compressed
  size: 0, // Track cache size
  // Performance optimizations
  stats: { totalItems: 0, totalValue: 0, totalQuantity: 0, lowStockItems: 0 } // Cache stats
};

// API configuration with highly optimized settings
const API_CONFIG = {
  timeout: 10000, // Reduced timeout for faster failure detection
  pageSize: 500, // Increased page size for fewer requests
  retryAttempts: 1, // Reduced retry attempts for faster loading
  retryDelay: 200, // Faster retry delay
  batchSize: 10, // Increased batch size for more parallel requests
  maxPages: 10, // Reduced max pages for faster loading
  compression: true, // Enable compression if supported
};

const InventoryPage = () => {
  const [inventory, setInventory] = useState<Liquor[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedBrand, setSelectedBrand] = useState<string>("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [expandedProducts, setExpandedProducts] = useState<Record<string, boolean>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkImportModalOpen, setIsBulkImportModalOpen] = useState(false);
  const [isMultiItemFormOpen, setIsMultiItemFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Liquor | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; item: Liquor | null }>({
    isOpen: false,
    item: null
  });
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchTime, setLastFetchTime] = useState<Date | null>(null);
  const [fetchProgress, setFetchProgress] = useState<{ current: number; total: number } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [goToPage, setGoToPage] = useState('');
  const [, setIsRefreshing] = useState(false);
  const [isOptimisticUpdate, setIsOptimisticUpdate] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Abort controller for request cancellation
  const abortControllerRef = useRef<AbortController | null>(null);

  // Check if cache is valid with modification time consideration
  const isCacheValid = () => {
    return inventoryCache.data && 
           (Date.now() - inventoryCache.timestamp) < inventoryCache.ttl &&
           inventoryCache.lastModified <= inventoryCache.timestamp;
  };

  // Note: Removed complex search index building in favor of simpler, more reliable search logic

  // Note: Removed unused timeout promise function

  // Use the performance utility for retry with backoff
  const retryApiCall = async (apiCall: () => Promise<any>) => {
    return retryWithBackoff(apiCall, API_CONFIG.retryAttempts, API_CONFIG.retryDelay);
  };

  // Optimized single page fetch with timeout and retry
  const fetchPage = async (url: string, _signal: AbortSignal) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);
    
    try {
      // Import the authenticatedRequest function to use proper authentication
      const { authenticatedRequest } = await import('../utils/api');
      
      // Extract the endpoint path from the URL
      let endpoint: string;
      
      if (url.startsWith('https')) {
        // If it's a full URL, extract just the path and search params
        const urlObj = new URL(url);
        let pathname = urlObj.pathname;
        
        // Remove the /api prefix if it exists to avoid double /api/
        if (pathname.startsWith('/api/')) {
          pathname = pathname.substring(4); // Remove '/api' prefix
        }
        
        endpoint = pathname + urlObj.search;
        

      } else {
        // If it's a relative path, use it directly
        endpoint = url;
        

      }
      
      // Use authenticatedRequest for proper authentication handling
      const response = await authenticatedRequest(endpoint, {
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request was cancelled');
      }
      throw error;
    }
  };

  // Optimized inventory fetching with parallel requests and progressive display
  const fetchInventory = useCallback(async (forceRefresh = false) => {
    try {
      // Check cache first (unless force refresh)
      if (!forceRefresh && isCacheValid()) {
        setInventory(inventoryCache.data!);
        setLastFetchTime(new Date(inventoryCache.timestamp));
        setLoading(false);
        setError(null);

        return;
      }

      setLoading(true);
      setError(null);
      setIsRefreshing(forceRefresh);
      
      // Cancel any ongoing request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      // Create new abort controller
      abortControllerRef.current = new AbortController();
      const signal = abortControllerRef.current.signal;

      let allInventoryItems: any[] = [];
      let nextUrl = `/inventory/?page_size=${API_CONFIG.pageSize}`;
      let pageCount = 0;
      const maxPages = API_CONFIG.maxPages; // Use config for max pages
      
      // First, fetch the initial page to show data immediately
      setFetchProgress({ current: 1, total: 1 });
      
      try {
        const firstPageData = await retryApiCall(() => fetchPage(nextUrl, signal));
        
        if (firstPageData.results && Array.isArray(firstPageData.results)) {
          allInventoryItems = [...allInventoryItems, ...firstPageData.results];
          
                  // Immediately display first page data
        const initialMappedInventory = mapInventoryData(allInventoryItems);
        setInventory(initialMappedInventory);
        setLastFetchTime(new Date());
        
        // Update cache with initial data
        inventoryCache.data = initialMappedInventory;
        inventoryCache.timestamp = Date.now();
        
        // Search functionality now uses simpler, more reliable logic
        }
        
        nextUrl = firstPageData.next || null;
        pageCount = 1;
        
        // If there are more pages, fetch them in parallel batches
        if (nextUrl && pageCount < maxPages) {
          const remainingPages: string[] = [];
          let currentNextUrl = nextUrl;
          
          // Collect all remaining page URLs first
          while (currentNextUrl && pageCount < maxPages) {
            remainingPages.push(currentNextUrl);
            pageCount++;
            
            // Fetch the next page URL
            try {
              const pageData = await retryApiCall(() => fetchPage(currentNextUrl, signal));
              currentNextUrl = pageData.next || null;
            } catch (error) {
              break;
            }
          }
          
          // Fetch remaining pages in parallel batches
          if (remainingPages.length > 0) {
            const batchSize = API_CONFIG.batchSize;
            for (let i = 0; i < remainingPages.length; i += batchSize) {
              const batch = remainingPages.slice(i, i + batchSize);
              
              try {
                const batchPromises = batch.map((url, _index) => 
                  retryApiCall(() => fetchPage(url, signal))
                    .then(data => ({ data, pageIndex: i + _index + 1 }))
                    .catch(error => ({ error, pageIndex: i + _index + 1 }))
                );
                
                const batchResults = await Promise.allSettled(batchPromises);
                
                // Process successful results
                const newItems: any[] = [];
                batchResults.forEach((result, _index) => {
                  if (result.status === 'fulfilled' && 'data' in result.value) {
                    const { data } = result.value;
                    if (data.results && Array.isArray(data.results)) {
                      newItems.push(...data.results);
                    }
                  }
                });
                
                if (newItems.length > 0) {
                  allInventoryItems = [...allInventoryItems, ...newItems];
                  
                  // Update inventory with new data
                  const updatedMappedInventory = mapInventoryData(allInventoryItems);
                  setInventory(updatedMappedInventory);
                  
                  // Update cache
                  inventoryCache.data = updatedMappedInventory;
                  inventoryCache.timestamp = Date.now();
                  
                  // Search functionality now uses simpler, more reliable logic

                }
                
                setFetchProgress({ current: Math.min(i + batchSize, remainingPages.length), total: remainingPages.length });
                
                // Minimal delay between batches for faster loading
                if (i + batchSize < remainingPages.length) {
                  await new Promise(resolve => setTimeout(resolve, 50));
                }
                
              } catch (error) {
                if (signal.aborted) {
                  return;
                }
              }
            }
          }
        }
        
      } catch (error) {
        if (signal.aborted) {
          return;
        }
        throw error;
      }
      
      setFetchProgress(null);
      
    } catch (err) {
      
      let errorMessage = 'Failed to load inventory data';
      
      if (err instanceof TypeError && err.message.includes('fetch')) {
        errorMessage = 'Unable to connect to the server. Please check if the backend is running on http://127.0.0.1:8000';
      } else if (err instanceof Error) {
        if (err.message.includes('Authentication expired') || err.message.includes('No access token')) {
          errorMessage = 'Authentication expired. Please log in again.';
          // Clear inventory and redirect to login
          setInventory([]);
          // Import and use navigation utility
          import('../utils/navigation').then(({ navigateToLogin }) => {
            navigateToLogin();
          });
          return;
        } else if (err.message.includes('timeout')) {
          errorMessage = 'Request timed out. The server is taking too long to respond.';
        } else if (err.message.includes('cancelled')) {
          errorMessage = 'Request was cancelled.';
        } else if (err.message.includes('CORS')) {
          errorMessage = 'CORS error: Backend server needs to allow requests from this domain';
        } else if (err.message.includes('404')) {
          errorMessage = 'API endpoint not found. Please verify the backend API is properly configured';
        } else if (err.message.includes('500')) {
          errorMessage = 'Server error. Please check the backend logs for more details';
        } else {
          errorMessage = err.message;
        }
      }
      
      setError(errorMessage);
      setInventory([]); // Set empty array on error
    } finally {
      setLoading(false);
      setIsRefreshing(false);
      setIsOptimisticUpdate(false);
      abortControllerRef.current = null;
    }
  }, []);

  // Optimized helper function to map inventory data with better performance
  const mapInventoryData = useCallback((items: any[]): Liquor[] => {
    return items.map((item: any) => {
      // Handle different possible field names from API
      const productName = item.product || item.name || 'Unknown Product';
      const productBrand = item.brand || 'Unknown Brand';
      const productType = item.type?.name || item.type || 'Unknown';
      const productFlavor = item.flavor?.name || item.flavour || 'Unknown';
      const productDescription = item.description || '';
      const productCategory = item.category || 'Unknown';
      // Removed productImage variable
      const productTags = Array.isArray(item.tags) ? item.tags : [];
      
      // Map variants with proper type conversion
      const mappedVariants = (item.variants || []).map((variant: any) => ({
        size: variant.size,
        price: typeof variant.price === 'string' ? parseFloat(variant.price) : (variant.price || 0),
        quantity: variant.stock || variant.quantity || 0,
        threshold: variant.threshold || 0
      }));
      
      const mappedItem = {
        id: item.id?.toString() || Date.now().toString(),
        name: productName,
        brand: productBrand,
        type: productType,
        flavour: productFlavor,
        description: productDescription,
        category: productCategory,
        image: item.image || "https://images.pexels.com/photos/602750/pexels-photo-602750.jpeg?auto=compress&cs=tinysrgb&w=80&h=80&fit=crop",
        tags: productTags,
        variants: mappedVariants
      };
      
      return mappedItem;
    });
  }, []);



  // Optimized data fetching with better cleanup
  useEffect(() => {
    let isMounted = true;
    
    if (isMounted) {
      fetchInventory();
    }
    
    // Cleanup function to cancel ongoing requests
    return () => {
      isMounted = false;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchInventory]);

  // Handle refresh with force refresh
  const handleRefresh = () => {
    fetchInventory(true);
  };

  // Optimized totals calculation with memoization
  const getProductTotals = useCallback((variants: LiquorVariant[]) => {
    return variants.reduce(
      (acc, variant) => ({
        totalQuantity: acc.totalQuantity + variant.quantity,
        totalValue: acc.totalValue + variant.quantity * variant.price,
      }),
      { totalQuantity: 0, totalValue: 0 }
    );
  }, []);

  // Optimized low stock check with memoization
  const hasLowStockVariants = useCallback((variants: LiquorVariant[]) => {
    return variants.some(variant => variant.quantity <= variant.threshold);
  }, []);

  // Calculate overall inventory stats with memoization and caching
  const stats = useMemo(() => {
    // Check if we have cached stats and inventory hasn't changed
    if (inventoryCache.stats.totalItems > 0 && 
        inventoryCache.stats.totalItems === inventory.length) {
      return inventoryCache.stats;
    }
    
    const calculatedStats = inventory.reduce(
      (acc, item) => {
        const { totalQuantity, totalValue } = getProductTotals(item.variants);
        const isLowStock = hasLowStockVariants(item.variants);
        
        return {
          totalItems: acc.totalItems + 1,
          totalValue: acc.totalValue + totalValue,
          totalQuantity: acc.totalQuantity + totalQuantity,
          lowStockItems: acc.lowStockItems + (isLowStock ? 1 : 0),
        };
      },
      { totalItems: 0, totalValue: 0, totalQuantity: 0, lowStockItems: 0 }
    );
    
    // Cache the calculated stats
    inventoryCache.stats = calculatedStats;
    
    return calculatedStats;
  }, [inventory, getProductTotals, hasLowStockVariants]);



  // Real-time filtered inventory without caching for immediate results
  const filteredInventory = useMemo(() => {
    // Early return if no filters applied
    if (!selectedCategory && !selectedBrand && !searchTerm.trim()) {
      return inventory;
    }

    let filtered = inventory;

    // Apply category filter first (most restrictive)
    if (selectedCategory && selectedCategory !== '') {
      filtered = filtered.filter(item => item.category === selectedCategory);
    }

    // Apply brand filter
    if (selectedBrand && selectedBrand !== '') {
      filtered = filtered.filter(item => item.brand === selectedBrand);
    }

    // Apply search term filter with product name-only search logic
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      const searchWords = searchLower.split(/\s+/).filter(word => word.length > 0);
      
      filtered = filtered.filter((item) => {
        // Search only in the product name field
        const productName = item.name.toLowerCase();
        
        // Check if all search words are found in the product name
        return searchWords.every(word => productName.includes(word));
      });
    }

    return filtered;
  }, [inventory, searchTerm, selectedCategory, selectedBrand]);

  // Memoized pagination logic
  const paginationData = useMemo(() => {
    const totalPages = Math.ceil(filteredInventory.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedInventory = filteredInventory.slice(startIndex, endIndex);
    
    return {
      totalPages,
      startIndex,
      endIndex,
      paginatedInventory
    };
  }, [filteredInventory, currentPage, itemsPerPage]);

  const { totalPages, startIndex, endIndex, paginatedInventory } = paginationData;



  // Optimized unique categories and brands with better performance and caching
  const availableCategories = useMemo(() => {
    if (inventory.length === 0) return [];
    
    // Use cached categories if available and inventory hasn't changed
    if (inventoryCache.data && inventoryCache.data.length === inventory.length) {
      const cachedCategories = Array.from(new Set(inventoryCache.data.map(item => item.category))).sort();
      return cachedCategories;
    }
    
    const categories = new Set<string>();
    for (const item of inventory) {
      categories.add(item.category);
    }
    return Array.from(categories).sort();
  }, [inventory]);

  const availableBrands = useMemo(() => {
    if (inventory.length === 0) return [];
    
    // Use cached brands if available and inventory hasn't changed
    if (inventoryCache.data && inventoryCache.data.length === inventory.length) {
      const cachedBrands = Array.from(new Set(inventoryCache.data.map(item => item.brand))).sort();
      return cachedBrands;
    }
    
    const brands = new Set<string>();
    for (const item of inventory) {
      brands.add(item.brand);
    }
    return Array.from(brands).sort();
  }, [inventory]);

  // Enhanced search handler with debouncing for better performance
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
  }, []);

  // Note: Removed unused debounced search function

  // Clear search function
  const clearSearch = useCallback(() => {
    setSearchTerm("");
    setSelectedCategory("");
    setSelectedBrand("");
    searchInputRef.current?.focus();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Reset to first page when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
    setGoToPage('');
  }, [searchTerm, selectedCategory, selectedBrand]);

  // Toggle variant visibility with useCallback
  const toggleVariantView = useCallback((productId: string) => {
    setExpandedProducts((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }));
  }, []);

  // Handle adding/editing item with seamless updates (no page refresh)
  // Flow: 
  // 1. For new items: Create temp item → API call → Replace temp with real item
  // 2. For edits: Update existing item directly
  const handleAddItem = useCallback((itemData: Omit<Liquor, 'id'>, actualId?: string) => {
    console.log('handleAddItem called with:', { itemData, actualId, editingItem });
    
    if (editingItem) {
      // Update existing item seamlessly
      const updatedItem = { ...itemData, id: editingItem.id };
      setInventory(prev => prev.map(item => 
        item.id === editingItem.id ? updatedItem : item
      ));
      
      // Update cache with the updated item
      if (inventoryCache.data) {
        inventoryCache.data = inventoryCache.data.map(item => 
          item.id === editingItem.id ? updatedItem : item
        );
        inventoryCache.lastModified = Date.now();

      }
    } else {
      if (actualId) {
        // Replace temporary item with real item using actual ID from API
        const realItem = { ...itemData, id: actualId };
        console.log('Replacing temp item with real item:', realItem);
        
        setInventory(prev => {
          // Find the most recent temporary item (should be at the beginning of the array)
          const tempItemIndex = prev.findIndex(item => item.id.startsWith('temp_'));
          if (tempItemIndex !== -1) {
            const updated = [...prev];
            updated[tempItemIndex] = realItem;
            console.log('Updated inventory after replacement:', updated);
            return updated;
          }
          // If no temp item found, just add the real item
          console.log('No temp item found, adding real item:', realItem);
          return [realItem, ...prev];
        });
        
        // Update cache with the real item
        if (inventoryCache.data) {
          const tempItemIndex = inventoryCache.data.findIndex(item => item.id.startsWith('temp_'));
          if (tempItemIndex !== -1) {
            inventoryCache.data[tempItemIndex] = realItem;
          } else {
            inventoryCache.data = [realItem, ...inventoryCache.data];
          }
          inventoryCache.lastModified = Date.now();
        }
      } else {
        // Add new item seamlessly with a temporary ID
        const newItem = { ...itemData, id: `temp_${Date.now()}` };
        console.log('Adding new item with temp ID:', newItem);
        
        setInventory(prev => {
          const updated = [newItem, ...prev];
          console.log('Inventory after adding temp item:', updated);
          return updated;
        });
        
        // Update cache with the new item
        if (inventoryCache.data) {
          inventoryCache.data = [newItem, ...inventoryCache.data];
          inventoryCache.lastModified = Date.now();
        }
      }
    }
    
    // Mark as optimistic update for UI feedback
    setIsOptimisticUpdate(true);
    
    // Clear optimistic update flag after a short delay
    setTimeout(() => {
      setIsOptimisticUpdate(false);
    }, 2000);
  }, [editingItem]);

  // Handle edit action with useCallback
  const handleEditItem = useCallback((item: Liquor) => {
    setEditingItem(item);
    setIsModalOpen(true);
  }, []);

  // Handle delete action with useCallback
  const handleDeleteItem = useCallback((item: Liquor) => {
    setDeleteConfirm({ isOpen: true, item });
  }, []);

  // Confirm delete action with seamless update (no page refresh)
  const confirmDelete = async () => {
    if (!deleteConfirm.item) return;
    
    setDeleteLoading(true);
    setDeleteError(null);
    
    // Optimistic delete
    const deletedItem = deleteConfirm.item;
    setInventory(prev => prev.filter(item => item.id !== deletedItem.id));
    
    try {

      
      const response = await deleteInventoryItem(deletedItem.id);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // Revert optimistic update on error
        setInventory(prev => [...prev, deletedItem]);
        
        if (response.status === 404) {
          throw new Error('Item not found. It may have already been deleted.');
        } else if (response.status === 403) {
          throw new Error('You do not have permission to delete this item.');
        } else if (response.status === 500) {
          throw new Error('Server error. Please try again later.');
        } else {
          throw new Error(errorData.detail || errorData.message || `HTTP ${response.status}: ${response.statusText}`);
        }
      }
      
      
      
      // Update cache with the deleted item removed
      if (inventoryCache.data) {
        inventoryCache.data = inventoryCache.data.filter(item => item.id !== deletedItem.id);
        inventoryCache.lastModified = Date.now();

      }
      
      // Close modal
      setDeleteConfirm({ isOpen: false, item: null });
      
    } catch (error) {
      
      let errorMessage = 'Failed to delete item';
      
      if (error instanceof TypeError && error.message.includes('fetch')) {
        errorMessage = 'Unable to connect to the server. Please check if the backend is running on http://127.0.0.1:8000';
      } else if (error instanceof Error) {
        if (error.message.includes('Authentication expired') || error.message.includes('No access token')) {
          errorMessage = 'Authentication expired. Please log in again.';
          // Import and use navigation utility
          import('../utils/navigation').then(({ navigateToLogin }) => {
            navigateToLogin();
          });
          return;
        }
        errorMessage = error.message;
      }
      
      setDeleteError(errorMessage);
    } finally {
      setDeleteLoading(false);
    }
  };

  // Cancel delete action
  const cancelDelete = () => {
    setDeleteConfirm({ isOpen: false, item: null });
    setDeleteError(null);
  };

  // Handle modal close
  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingItem(null);
  };

  // Handle bulk import completion
  const handleBulkImportComplete = useCallback((results: any[]) => {
    // Add imported items seamlessly to inventory
    if (results && results.length > 0) {
      const newItems = results.map((item: any) => ({
        ...item,
        id: item.id?.toString() || `temp_${Date.now()}_${Math.random()}` // Use actual ID if available, otherwise temp ID
      }));
      
      setInventory(prev => [...newItems, ...prev]);
      
      // Update cache
      if (inventoryCache.data) {
        inventoryCache.data = [...newItems, ...inventoryCache.data];
        inventoryCache.lastModified = Date.now();

      }
      
      // Mark as optimistic update
      setIsOptimisticUpdate(true);
      setTimeout(() => setIsOptimisticUpdate(false), 2000);
    }
    
    setIsBulkImportModalOpen(false);
  }, []);

  // Handle multi-item form completion
  const handleMultiItemFormComplete = useCallback((items: any[]) => {
    // Add multiple items seamlessly to inventory
    if (items && items.length > 0) {
      const newItems = items.map((item: any) => {
        // Try multiple possible ID fields from the API response
        const itemId = item.id?.toString() || 
                       item.product_id?.toString() || 
                       item.inventory_id?.toString() ||
                       item.pk?.toString() ||
                       item.uuid?.toString() ||
                       item.item_id?.toString();
        
        if (!itemId) {
          console.error('No ID found for item:', item);
          console.error('Available keys in item:', Object.keys(item));
          throw new Error(`API response item missing ID field. Item: ${JSON.stringify(item)}`);
        }
        
        return {
          ...item,
          id: itemId // Use actual ID, no fallback to temp ID
        };
      });
      
      setInventory(prev => [...newItems, ...prev]);
      
      // Update cache
      if (inventoryCache.data) {
        inventoryCache.data = [...newItems, ...inventoryCache.data];
        inventoryCache.lastModified = Date.now();

      }
      
      // Mark as optimistic update
      setIsOptimisticUpdate(true);
      setTimeout(() => setIsOptimisticUpdate(false), 2000);
    }
    
    setIsMultiItemFormOpen(false);
  }, []);

  // Handle export to Excel via backend API
  const handleExportExcel = useCallback(async () => {
    try {
      setExportLoading(true);
      setExportError(null);
      
      // Get access token for authentication
      const { getAccessToken } = await import('../utils/auth');
      const token = getAccessToken();
      
      if (!token) {
        throw new Error('Authentication token not found. Please log in again.');
      }
      
      // Simple API call to Excel export endpoint
      const response = await fetch('http://127.0.0.1:8000/api/inventory/excel-export/', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Export failed: HTTP ${response.status}`);
      }
      
      // Get the file as blob and download it
      const blob = await response.blob();
      
      // Check if we got a valid file
      if (blob.size === 0) {
        throw new Error('Received empty file from server');
      }
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `inventory_export_${new Date().toISOString().split('T')[0]}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
      
      setExportSuccess('Inventory exported successfully!');
      setTimeout(() => setExportSuccess(null), 3000);
      
    } catch (error) {
      let errorMessage = 'Failed to export inventory';
      
      if (error instanceof TypeError && error.message.includes('fetch')) {
        errorMessage = 'Unable to connect to the server. Please check if the backend is running on http://127.0.0.1:8000';
      } else if (error instanceof Error) {
        if (error.message.includes('Authentication expired') || error.message.includes('No access token')) {
          errorMessage = 'Authentication expired. Please log in again.';
          import('../utils/navigation').then(({ navigateToLogin }) => {
            navigateToLogin();
          });
          return;
        }
        errorMessage = error.message;
      }
      
      setExportError(errorMessage);
      setTimeout(() => setExportError(null), 5000);
      
    } finally {
      setExportLoading(false);
    }
  }, []);



  return (
    <div className="relative min-h-screen bg-gray-50 overflow-x-hidden">
      <div className="px-4 lg:px-6">
        {/* Premium Header */}
        <PremiumHeader
          title="Inventory Management"
          subtitle="Manage your liquor inventory and track stock levels"
          stats={loading ? undefined : stats}
          loading={loading}
          lastFetchTime={lastFetchTime}
          isOptimisticUpdate={isOptimisticUpdate}
          onRefresh={handleRefresh}
          onAddItem={() => setIsModalOpen(true)}
          onBulkImport={() => setIsBulkImportModalOpen(true)}
          onQuickAddMultiple={() => setIsMultiItemFormOpen(true)}
          onExportExcel={handleExportExcel}
          exportLoading={exportLoading}
        />

        {/* Enhanced Search and Filter */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="space-y-4">
            {/* Main Search Bar */}
            <div className="flex flex-col lg:flex-row gap-3">
              <div className="flex-1 relative group">
                <Search
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-purple-500 transition-colors"
                  size={20}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by product name..."
                  value={searchTerm}
                  onChange={handleSearchChange}
                  className="w-full pl-10 pr-12 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
                />
                {searchTerm && (
                  <button
                    onClick={clearSearch}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <X size={16} className="text-gray-400 hover:text-gray-600" />
                  </button>
                )}
              </div>
              
              <div className="flex gap-2">
                <button
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  className={`flex items-center gap-2 px-4 py-3 border rounded-xl transition-all duration-200 ${
                    showAdvancedFilters || selectedCategory || selectedBrand
                      ? 'border-purple-500 bg-purple-50 text-purple-700'
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <Filter size={18} />
                  <span className="hidden sm:inline">Filters</span>
                  {(selectedCategory || selectedBrand) && (
                    <span className="bg-purple-600 text-white text-xs px-2 py-1 rounded-full">
                      {[selectedCategory, selectedBrand].filter(Boolean).length}
                    </span>
                  )}
                </button>
                
                {(selectedCategory || selectedBrand) && (
                  <button
                    onClick={() => {
                      setSelectedCategory("");
                      setSelectedBrand("");
                    }}
                    className="flex items-center gap-2 px-4 py-3 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    <X size={18} />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Advanced Filters */}
            {showAdvancedFilters && (
              <div className="border-t border-gray-100 pt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Category Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Category
                    </label>
                    <FilterDropdown
                      value={selectedCategory}
                      onChange={setSelectedCategory}
                      options={availableCategories}
                      placeholder="All Categories"
                      icon={<Package size={18} />}
                    />
                  </div>

                  {/* Brand Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Brand
                    </label>
                    <FilterDropdown
                      value={selectedBrand}
                      onChange={setSelectedBrand}
                      options={availableBrands}
                      placeholder="All Brands"
                      icon={<Package size={18} />}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Search Status */}
            {(searchTerm || selectedCategory || selectedBrand) && (
              <div className="flex items-center justify-between text-sm text-gray-600 bg-gray-50 rounded-lg px-4 py-2">
                <div className="flex items-center gap-2">
                  <Search size={16} className="text-purple-500" />
                  <span>
                    {filteredInventory.length} of {inventory.length} items
                    {searchTerm && ` matching product name "${searchTerm}"`}
                    {selectedCategory && ` in ${selectedCategory}`}
                    {selectedBrand && ` by ${selectedBrand}`}
                  </span>
                </div>
                <button
                  onClick={clearSearch}
                  className="text-purple-600 hover:text-purple-700 font-medium"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Premium Inventory Display */}
        {loading && !error ? (
          <div className="space-y-6">
            <LoadingSkeleton type="table" count={5} />
            {fetchProgress && fetchProgress.current > 1 && (
              <div className="text-center py-4">
                <p className="text-gray-400 text-sm">
                  Loading additional pages ({fetchProgress.current}/{fetchProgress.total})...
                </p>
                <p className="text-gray-400 text-xs mt-1">
                  Data is being loaded progressively. You can start browsing while more items load in the background.
                </p>
              </div>
            )}
          </div>
          ) : error ? (
            <div className="text-center py-12">
              <AlertTriangle className="mx-auto text-red-400 mb-4" size={48} />
              <p className="text-red-500 text-lg font-semibold mb-2">Failed to Load Inventory</p>
              <p className="text-gray-600 text-sm mb-6">{error}</p>
              <p className="text-gray-400 text-sm mb-4">Please check your internet connection and try again.</p>
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                {loading ? 'Retrying...' : 'Retry'}
              </button>
            </div>
          ) : paginatedInventory.length === 0 ? (
            <div className="text-center py-12">
              <Package className="mx-auto text-gray-400 mb-4" size={48} />
              {searchTerm ? (
                <>
                  <p className="text-gray-500 text-lg">No products found with name matching "{searchTerm}"</p>
                  <p className="text-gray-400 text-sm mt-2">Try adjusting your search terms or add new items</p>
                </>
              ) : inventory.length === 0 ? (
                <>
                  <p className="text-gray-500 text-lg">No inventory items found</p>
                  <p className="text-gray-400 text-sm mt-2 mb-4">Start by adding your first product to the inventory</p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      onClick={handleRefresh}
                      disabled={loading}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                      Refresh
                    </button>
                    <button
                      onClick={() => setIsModalOpen(true)}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                      <Plus size={16} />
                      Add First Item
                    </button>
                  </div>
                </>
              ) : currentPage > totalPages && totalPages > 0 ? (
                <>
                  <p className="text-gray-500 text-lg">No items on this page</p>
                  <p className="text-gray-400 text-sm mt-2">Try going back to page 1</p>
                  <button
                    onClick={() => setCurrentPage(1)}
                    className="mt-4 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                  >
                    Go to First Page
                  </button>
                </>
              ) : (
                <>
                  <p className="text-gray-500 text-lg">All products are filtered out</p>
                  <p className="text-gray-400 text-sm mt-2">Try clearing your search or adding new items</p>
                </>
              )}
            </div>
          ) : (
          <>
            {/* Premium Inventory Table */}
            <PremiumTable
              items={paginatedInventory}
              expandedProducts={expandedProducts}
              onToggleExpand={toggleVariantView}
              onEdit={handleEditItem}
              onDelete={handleDeleteItem}
              getProductTotals={getProductTotals}
              hasLowStockVariants={hasLowStockVariants}
            />
          </>
        )}

        {/* Pagination Controls */}
        {!loading && !error && filteredInventory.length > itemsPerPage && (
          <div className="bg-white rounded-xl shadow-lg p-4 border border-gray-100 mt-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {startIndex + 1} to {Math.min(endIndex, filteredInventory.length)} of {filteredInventory.length} items
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={16} />
                </button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-2 text-sm font-medium rounded-md ${
                        currentPage === page
                          ? 'bg-purple-600 text-white'
                          : 'text-gray-500 bg-white border border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={16} />
                </button>
                
                {totalPages > 5 && (
                  <div className="flex items-center gap-2 ml-4">
                    <span className="text-sm text-gray-500">Go to:</span>
                    <input
                      type="number"
                      min="1"
                      max={totalPages}
                      value={goToPage}
                      onChange={(e) => setGoToPage(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          const page = parseInt(goToPage);
                          if (page >= 1 && page <= totalPages) {
                            setCurrentPage(page);
                            setGoToPage('');
                          }
                        }
                      }}
                      placeholder={currentPage.toString()}
                      className="w-16 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    />
                    <span className="text-sm text-gray-500">of {totalPages}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Item Modal */}
      <AddItemModal
        isOpen={isModalOpen}
        onClose={handleModalClose}
        onSubmit={handleAddItem}
        editingItem={editingItem}
      />

      {/* Bulk Import Modal */}
      <BulkImportModal
        isOpen={isBulkImportModalOpen}
        onClose={() => setIsBulkImportModalOpen(false)}
        onImportComplete={handleBulkImportComplete}
        existingInventory={inventory}
      />

      {/* Multi-Item Form Modal */}
      <MultiItemForm
        isOpen={isMultiItemFormOpen}
        onClose={() => setIsMultiItemFormOpen(false)}
        onSubmit={handleMultiItemFormComplete}
        existingInventory={inventory}
      />

      {/* Delete Confirmation Modal */}
      {deleteConfirm.isOpen && deleteConfirm.item && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            {/* Header */}
            <div className="bg-gradient-to-r from-red-600 to-red-700 px-6 py-4 text-white rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/10 rounded-lg">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Delete Product</h2>
                  <p className="text-red-100 text-sm">This action cannot be undone</p>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="mb-6">
                <p className="text-gray-900 text-lg mb-2">
                  Are you sure you want to delete this product?
                </p>
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <div className="flex items-center gap-3">
                    <img
                      src={deleteConfirm.item.image}
                      alt={deleteConfirm.item.name}
                      className="h-12 w-12 rounded-lg object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          "https://images.pexels.com/photos/602750/pexels-photo-602750.jpeg?auto=compress&cs=tinysrgb&w=80&h=80&fit=crop";
                      }}
                    />
                    <div>
                      <p className="font-semibold text-gray-900">{deleteConfirm.item.name}</p>
                      <p className="text-sm text-gray-600">{deleteConfirm.item.brand}</p>
                      <p className="text-xs text-gray-500">{deleteConfirm.item.variants.length} variant(s)</p>
                    </div>
                  </div>
                </div>
                <p className="text-gray-600 text-sm mt-4">
                  This will permanently remove the product and all its variants from your inventory.
                </p>
                
                {/* Error Message */}
                {deleteError && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center gap-2">
                      <AlertTriangle size={16} className="text-red-500" />
                      <p className="text-red-700 text-sm font-medium">{deleteError}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={cancelDelete}
                  disabled={deleteLoading}
                  className="px-6 py-2.5 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={deleteLoading}
                  className="px-6 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deleteLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 size={16} />
                      Delete Product
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Bottom padding to ensure content doesn't get hidden behind sidebar */}
      <div className="h-24"></div>
      
      {/* Toast Notifications */}
      {exportSuccess && (
        <div className="fixed bottom-6 right-6 bg-green-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 bg-white rounded-full flex items-center justify-center">
              <svg className="w-3 h-3 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="font-medium">{exportSuccess}</span>
          </div>
        </div>
      )}
      
      {exportError && (
        <div className="fixed bottom-6 right-6 bg-red-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 bg-white rounded-full flex items-center justify-center">
              <svg className="w-3 h-3 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="font-medium">{exportError}</span>
          </div>
        </div>
      )}
    </div>
  );
};





export { InventoryPage };