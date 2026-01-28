import React, { useState, useCallback, useEffect } from 'react';
import { X, Plus, Trash2, Package, Tag, Layers, ChevronDown, Zap, Droplets, Check, AlertCircle, Save, FileText, Loader2, Search } from 'lucide-react';
import { bulkCreateInventoryItems } from '../utils/api';

// Interface for product type from API
interface ProductType {
  id: number;
  name: string;
  description: string;
  category: string;
  created_at: string;
  updated_at: string;
}

// Interface for product flavor from API
interface ProductFlavor {
  id: number;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface MultiItemFormData {
  id: string;
  name: string;
  brand: string;
  type: string;
  flavour: string;
  description: string;
  category: string;
  selectedSizes: string[];
  tags: string[];
  variants: {
    size: string;
    price: string;
    quantity: string;
    threshold: string;
  }[];
}

interface MultiItemFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (items: Omit<MultiItemFormData, 'id'>[]) => void;
  existingInventory: any[];
}

// Custom Dropdown Component (matching AddItemModal)
interface CustomDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string; description?: string }>;
  placeholder: string;
  icon: React.ReactNode;
  loading?: boolean;
  error?: boolean;
  disabled?: boolean;
  loadingText?: string;
  errorText?: string;
  emptyText?: string;
  className?: string;
}

const CustomDropdown: React.FC<CustomDropdownProps> = ({
  value,
  onChange,
  options,
  placeholder,
  icon,
  loading = false,
  error = false,
  disabled = false,
  loadingText = 'Loading...',
  errorText = 'Error loading options',
  emptyText = 'No options available',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const selectedOption = options.find(option => option.value === value);
  const filteredOptions = options.filter(option =>
    option.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchTerm('');
    setHighlightedIndex(-1);
  };

  const handleToggle = () => {
    if (!disabled && !loading) {
      setIsOpen(!isOpen);
      if (!isOpen) {
        setSearchTerm('');
        setHighlightedIndex(-1);
      }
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
          handleSelect(filteredOptions[highlightedIndex].value);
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
        disabled={disabled || loading}
        className={`w-full pl-10 pr-10 py-2.5 border-2 rounded-xl bg-white/90 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 text-left ${
          error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
        } ${disabled || loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} group`}
      >
        <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10">
          {loading ? (
            <Loader2 size={16} className="text-gray-400 animate-spin" />
          ) : (
            <div className="text-gray-400 group-hover:text-purple-500 transition-colors">
              {icon}
            </div>
          )}
        </div>
        
        <span className={`block truncate ${selectedOption ? 'text-gray-900' : 'text-gray-500'}`}>
          {loading ? loadingText : selectedOption ? selectedOption.label : placeholder}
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
            {loading ? (
              <div className="p-4 text-center text-gray-500">
                <Loader2 size={16} className="animate-spin mx-auto mb-2" />
                <span className="text-sm">{loadingText}</span>
              </div>
            ) : error ? (
              <div className="p-4 text-center text-red-500">
                <span className="text-sm">{errorText}</span>
              </div>
            ) : filteredOptions.length === 0 ? (
              <div className="p-4 text-center text-gray-500">
                <span className="text-sm">
                  {searchTerm ? 'No options match your search' : emptyText}
                </span>
              </div>
             ) : (
               filteredOptions.map((option, index) => (
                 <button
                   key={option.value}
                   type="button"
                   onClick={() => handleSelect(option.value)}
                   onMouseEnter={() => setHighlightedIndex(index)}
                   className={`w-full px-4 py-3 text-left transition-colors duration-150 flex items-center justify-between group ${
                     value === option.value 
                       ? 'bg-purple-100 text-purple-900' 
                       : highlightedIndex === index
                       ? 'bg-purple-50 text-purple-900'
                       : 'text-gray-700 hover:bg-purple-50'
                   }`}
                 >
                   <div className="flex-1">
                     <div className="font-medium">{option.label}</div>
                     {option.description && (
                       <div className="text-xs text-gray-500 mt-1">{option.description}</div>
                     )}
                   </div>
                   {value === option.value && (
                     <Check size={16} className="text-purple-600 flex-shrink-0" />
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

// Available options (these would come from API in real implementation)
const categoryOptions = [
  { value: 'Liquor', label: 'Liquor' },
  { value: 'Beer', label: 'Beer' },
  { value: 'Country Liquor', label: 'Country Liquor' }
];



const sizeOptions = {
  'Liquor': ['2L', 'L', 'F', 'H', 'N', '90', '60'],
  'Beer': ['650', '550', '350'],
  'Country Liquor': ['F', 'N', '90']
};

const tagOptions = ['Premium', 'Imported', 'Discount', 'Fast-selling', 'Limited Edition'];

export const MultiItemForm: React.FC<MultiItemFormProps> = React.memo(({ 
  isOpen, 
  onClose, 
  onSubmit, 
  existingInventory 
}) => {
  const [items, setItems] = useState<MultiItemFormData[]>([
    {
      id: '1',
      name: '',
      brand: '',
      type: '',
      flavour: '',
      description: '',
      category: '',
      selectedSizes: [],
      tags: [],
      variants: []
    }
  ]);
  const [errors, setErrors] = useState<Record<string, Record<string, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State for API submission
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiSuccess, setApiSuccess] = useState<string | null>(null);
  const [submissionProgress, setSubmissionProgress] = useState<{ current: number; total: number } | null>(null);

  // State for product types and flavors from API
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [typesError, setTypesError] = useState<string | null>(null);
  const [fetchProgress, setFetchProgress] = useState<{ current: number; total: number } | null>(null);

  const [productFlavors, setProductFlavors] = useState<ProductFlavor[]>([]);
  const [loadingFlavors, setLoadingFlavors] = useState(false);
  const [flavorsError, setFlavorsError] = useState<string | null>(null);
  const [flavorsFetchProgress, setFlavorsFetchProgress] = useState<{ current: number; total: number } | null>(null);

  // Generate unique ID for new items
  const generateId = useCallback(() => {
    return `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }, []);

  /**
   * Fetches product types from the backend API with pagination support
   * API Endpoint: http://127.0.0.1:8000/api/product-types/
   */
  const fetchProductTypes = async () => {
    try {
      setLoadingTypes(true);
      setTypesError(null);
      
      let allProductTypes: ProductType[] = [];
      let nextUrl = 'http://127.0.0.1:8000/api/product-types/';
      let pageCount = 0;
      
      // Fetch all pages
      while (nextUrl) {
        pageCount++;
        setFetchProgress({ current: pageCount, total: pageCount });
        
        const response = await fetch(nextUrl);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch product types: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        
        // Add current page results to our collection
        if (data.results && Array.isArray(data.results)) {
          allProductTypes = [...allProductTypes, ...data.results];
        }
        
        // Get next page URL
        nextUrl = data.next || null;
      }
      
      setFetchProgress(null);
      setProductTypes(allProductTypes);
      setTypesError(null);
      
    } catch (err) {
      let errorMessage = 'Failed to load product types';
      
      if (err instanceof TypeError && err.message.includes('fetch')) {
        errorMessage = 'Unable to connect to the server. Please check if the backend is running on http://127.0.0.1:8000';
      } else if (err instanceof Error) {
        if (err.message.includes('CORS')) {
          errorMessage = 'CORS error: Backend server needs to allow requests from this domain';
        } else if (err.message.includes('404')) {
          errorMessage = 'Product types API endpoint not found';
        } else if (err.message.includes('500')) {
          errorMessage = 'Server error. Please check the backend logs for more details';
        } else {
          errorMessage = err.message;
        }
      }
      
      setTypesError(errorMessage);
      setProductTypes([]);
    } finally {
      setLoadingTypes(false);
    }
  };

  /**
   * Fetches product flavors from the backend API with pagination support
   * API Endpoint: http://127.0.0.1:8000/api/product-flavors/
   */
  const fetchProductFlavors = async () => {
    try {
      setLoadingFlavors(true);
      setFlavorsError(null);
      
      let allProductFlavors: ProductFlavor[] = [];
      let nextUrl = 'http://127.0.0.1:8000/api/product-flavors/';
      let pageCount = 0;
      
      // Fetch all pages
      while (nextUrl) {
        pageCount++;
        setFlavorsFetchProgress({ current: pageCount, total: pageCount });
        
        const response = await fetch(nextUrl);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch product flavors: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        
        // Add current page results to our collection
        if (data.results && Array.isArray(data.results)) {
          allProductFlavors = [...allProductFlavors, ...data.results];
        }
        
        // Get next page URL
        nextUrl = data.next || null;
      }
      
      setFlavorsFetchProgress(null);
      setProductFlavors(allProductFlavors);
      setFlavorsError(null);
      
    } catch (err) {
      let errorMessage = 'Failed to load product flavors';
      
      if (err instanceof TypeError && err.message.includes('fetch')) {
        errorMessage = 'Unable to connect to the server. Please check if the backend is running on http://127.0.0.1:8000';
      } else if (err instanceof Error) {
        if (err.message.includes('CORS')) {
          errorMessage = 'CORS error: Backend server needs to allow requests from this domain';
        } else if (err.message.includes('404')) {
          errorMessage = 'Product flavors API endpoint not found';
        } else if (err.message.includes('500')) {
          errorMessage = 'Server error. Please check the backend logs for more details';
        } else {
          errorMessage = err.message;
        }
      }
      
      setFlavorsError(errorMessage);
      setProductFlavors([]);
    } finally {
      setLoadingFlavors(false);
    }
  };

  // Fetch product types and flavors when modal opens
  useEffect(() => {
    if (isOpen && productTypes.length === 0 && !loadingTypes) {
      fetchProductTypes();
    }
  }, [isOpen, productTypes.length, loadingTypes, fetchProductTypes]);

  useEffect(() => {
    if (isOpen && productFlavors.length === 0 && !loadingFlavors) {
      fetchProductFlavors();
    }
  }, [isOpen, productFlavors.length, loadingFlavors, fetchProductFlavors]);

  // Use API data only - no fallback data in production
  const availableProductTypes = productTypes;
  const availableProductFlavors = productFlavors;

  // Transform form data to API payload structure
  const transformFormDataToApiPayload = useCallback((formItems: MultiItemFormData[]) => {
    return formItems.map(item => {
      // Find the type_id and flavor_id from the selected names
      const selectedType = productTypes.find(type => type.name === item.type);
      const selectedFlavor = productFlavors.find(flavor => flavor.name === item.flavour);
      
      if (!selectedType || !selectedFlavor) {
        throw new Error(`Invalid type or flavor selection for item: ${item.name}`);
      }

      // Transform variants to match API structure
      const variants = item.variants.map(variant => ({
        size: variant.size,
        price: variant.price,
        stock: parseInt(variant.quantity),
        value: (parseFloat(variant.price) * parseInt(variant.quantity)).toFixed(2),
        threshold: parseInt(variant.threshold)
      }));

      return {
        product: item.name,
        description: item.description,
        category: item.category,
        brand: item.brand,
        image: null, // API expects null for image
        type_id: selectedType.id,
        flavor_id: selectedFlavor.id,
        variants: variants
      };
    });
  }, [productTypes, productFlavors]);

  // Add new item row
  const addItemRow = useCallback(() => {
    const newItem: MultiItemFormData = {
      id: generateId(),
      name: '',
      brand: '',
      type: '',
      flavour: '',
      description: '',
      category: '',
      selectedSizes: [],
      tags: [],
      variants: []
    };
    setItems(prev => [...prev, newItem]);
  }, [generateId]);

  // Remove item row
  const removeItemRow = useCallback((itemId: string) => {
    if (items.length > 1) {
      setItems(prev => prev.filter(item => item.id !== itemId));
      // Clear errors for removed item
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[itemId];
        return newErrors;
      });
    }
  }, [items.length]);

  // Update item field
  const updateItemField = useCallback((itemId: string, field: keyof MultiItemFormData, value: any) => {
    setItems(prev => prev.map(item => 
      item.id === itemId ? { ...item, [field]: value } : item
    ));
    
    // Clear error for this field
    if (errors[itemId]?.[field]) {
      setErrors(prev => ({
        ...prev,
        [itemId]: {
          ...prev[itemId],
          [field]: ''
        }
      }));
    }
  }, [errors]);

  // Handle category change (resets sizes and variants)
  const handleCategoryChange = useCallback((itemId: string, category: string) => {
    updateItemField(itemId, 'category', category);
    updateItemField(itemId, 'selectedSizes', []);
    updateItemField(itemId, 'variants', []);
  }, [updateItemField]);

  // Handle size selection
  const handleSizeToggle = useCallback((itemId: string, size: string) => {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const isSelected = item.selectedSizes.includes(size);
        let newSelectedSizes: string[];
        let newVariants = [...item.variants];

        if (isSelected) {
          // Remove size
          newSelectedSizes = item.selectedSizes.filter(s => s !== size);
          newVariants = item.variants.filter(v => v.size !== size);
        } else {
          // Add size
          newSelectedSizes = [...item.selectedSizes, size];
          newVariants = [...item.variants, {
            size,
            price: '',
            quantity: '',
            threshold: ''
          }];
        }

        return {
          ...item,
          selectedSizes: newSelectedSizes,
          variants: newVariants
        };
      }
      return item;
    }));
  }, []);

  // Handle variant field change
  const handleVariantChange = useCallback((itemId: string, size: string, field: string, value: string) => {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const newVariants = item.variants.map(variant => 
          variant.size === size ? { ...variant, [field]: value } : variant
        );
        return { ...item, variants: newVariants };
      }
      return item;
    }));

    // Clear error for this field
    const errorKey = `${size}_${field}`;
    if (errors[itemId]?.[errorKey]) {
      setErrors(prev => ({
        ...prev,
        [itemId]: {
          ...prev[itemId],
          [errorKey]: ''
        }
      }));
    }
  }, [errors]);

  // Handle tag toggle
  const handleTagToggle = useCallback((itemId: string, tag: string) => {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const isSelected = item.tags.includes(tag);
        const newTags = isSelected 
          ? item.tags.filter(t => t !== tag)
          : [...item.tags, tag];
        return { ...item, tags: newTags };
      }
      return item;
    }));
  }, []);

  // Validate all items
  const validateItems = useCallback(() => {
    const newErrors: Record<string, Record<string, string>> = {};

    items.forEach(item => {
      const itemErrors: Record<string, string> = {};

      // Basic field validation
      if (!item.name.trim()) itemErrors.name = 'Product name is required';
      if (!item.brand.trim()) itemErrors.brand = 'Brand is required';
      if (!item.type) itemErrors.type = 'Type is required';
      if (!item.flavour) itemErrors.flavour = 'Flavour is required';
      if (!item.description.trim()) itemErrors.description = 'Description is required';
      if (!item.category) itemErrors.category = 'Category is required';
      if (item.selectedSizes.length === 0) itemErrors.selectedSizes = 'At least one size must be selected';

      // Variant validation
      item.variants.forEach(variant => {
        if (!variant.price.trim() || parseFloat(variant.price) <= 0 || isNaN(parseFloat(variant.price))) {
          itemErrors[`${variant.size}_price`] = 'Valid price is required';
        }
        if (!variant.quantity.trim() || parseInt(variant.quantity) < 0 || isNaN(parseInt(variant.quantity))) {
          itemErrors[`${variant.size}_quantity`] = 'Valid quantity is required';
        }
        if (!variant.threshold.trim() || parseInt(variant.threshold) < 0 || isNaN(parseInt(variant.threshold))) {
          itemErrors[`${variant.size}_threshold`] = 'Valid threshold is required';
        }
      });

      if (Object.keys(itemErrors).length > 0) {
        newErrors[item.id] = itemErrors;
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [items]);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateItems()) return;

    setIsSubmitting(true);
    setApiError(null);
    setApiSuccess(null);
    setSubmissionProgress({ current: 0, total: items.length });
    
    try {
      // Transform form data to API payload structure
      const apiPayload = transformFormDataToApiPayload(items);
      
      // Show progress
      setSubmissionProgress({ current: 1, total: items.length });
      
      // Make API call to bulk-create endpoint
      const response = await bulkCreateInventoryItems(apiPayload);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      
      // Show success message
      setApiSuccess(`Successfully created ${items.length} item(s)!`);
      
      // Update progress
      setSubmissionProgress({ current: items.length, total: items.length });
      
      // Wait a moment to show success, then submit to parent component
      setTimeout(() => {
        onSubmit(items.map(item => {
          const { id, ...itemWithoutId } = item;
          return itemWithoutId;
        }));
        onClose();
      }, 1500);
      
    } catch (error) {
      let errorMessage = 'Failed to create inventory items';
      
      if (error instanceof TypeError && error.message.includes('fetch')) {
        errorMessage = 'Unable to connect to the server. Please check if the backend is running on http://127.0.0.1:8000';
      } else if (error instanceof Error) {
        if (error.message.includes('Authentication expired') || error.message.includes('No access token')) {
          errorMessage = 'Authentication expired. Please log in again.';
        } else if (error.message.includes('Invalid type or flavor selection')) {
          errorMessage = error.message;
        } else if (error.message.includes('CORS')) {
          errorMessage = 'CORS error: Backend server needs to allow requests from this domain';
        } else if (error.message.includes('404')) {
          errorMessage = 'Bulk-create API endpoint not found. Please verify the backend API is properly configured';
        } else if (error.message.includes('500')) {
          errorMessage = 'Server error. Please check the backend logs for more details';
        } else {
          errorMessage = error.message;
        }
      }
      
      setApiError(errorMessage);
      console.error('Failed to submit items:', error);
    } finally {
      setIsSubmitting(false);
      setSubmissionProgress(null);
    }
  }, [items, validateItems, onSubmit, onClose, transformFormDataToApiPayload]);

  // Reset form
  const handleClose = useCallback(() => {
    setItems([{
      id: '1',
      name: '',
      brand: '',
      type: '',
      flavour: '',
      description: '',
      category: '',
      selectedSizes: [],
      tags: [],
      variants: []
    }]);
    setErrors({});
    setIsSubmitting(false);
    setApiError(null);
    setApiSuccess(null);
    setSubmissionProgress(null);
    onClose();
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[90vh] overflow-hidden border border-gray-100">
        {/* Enhanced Header */}
        <div className="bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Layers size={22} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Add Multiple Product</h2>
                <p className="text-purple-100 mt-1 text-sm">
                  Add multiple inventory items simultaneously using the bulk-create API
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 hover:bg-white/20 rounded-xl transition-all duration-200 group"
            >
              <X size={18} className="text-white group-hover:scale-110 transition-transform" />
            </button>
          </div>
        </div>

        {/* Form Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-140px)]">
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Header Actions */}
            <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-100/50 rounded-xl p-4 border border-blue-200/50">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <FileText size={20} className="text-blue-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Batch Item Creation</h3>
                  <p className="text-gray-600 text-sm">Add multiple products at once using the bulk-create API to save time</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <span className="text-sm text-gray-600">
                  {items.length} item{items.length !== 1 ? 's' : ''}
                </span>
                <button
                  type="button"
                  onClick={addItemRow}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  <Plus size={16} />
                  Add Row
                </button>
              </div>
            </div>

            {/* API Loading States */}
            {(loadingTypes || loadingFlavors) && (
              <div className="bg-gradient-to-r from-amber-50 to-orange-100/50 rounded-xl p-4 border border-amber-200/50">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-amber-100 rounded-lg">
                    <Loader2 size={20} className="text-amber-600 animate-spin" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-amber-800">Loading Product Data</h4>
                    <p className="text-amber-700 text-sm">
                      {loadingTypes && loadingFlavors 
                        ? 'Loading product types and flavors...'
                        : loadingTypes 
                        ? 'Loading product types...'
                        : 'Loading product flavors...'
                      }
                    </p>
                    {fetchProgress && (
                      <p className="text-amber-600 text-xs mt-1">
                        Loading page {fetchProgress.current}...
                      </p>
                    )}
                    {flavorsFetchProgress && (
                      <p className="text-amber-600 text-xs mt-1">
                        Loading page {flavorsFetchProgress.current}...
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* API Submission Status */}
            {submissionProgress && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-100/50 rounded-xl p-4 border border-blue-200/50">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Loader2 size={20} className="text-blue-600 animate-spin" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-blue-800">Creating Inventory Items</h4>
                    <p className="text-blue-700 text-sm">
                      Processing {submissionProgress.current} of {submissionProgress.total} items...
                    </p>
                    <div className="mt-2 w-full bg-blue-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${(submissionProgress.current / submissionProgress.total) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* API Success Message */}
            {apiSuccess && (
              <div className="bg-gradient-to-r from-green-50 to-emerald-100/50 rounded-xl p-4 border border-green-200/50">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <Check size={20} className="text-green-600" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-green-800">Success!</h4>
                    <p className="text-green-700 text-sm">{apiSuccess}</p>
                  </div>
                </div>
              </div>
            )}

            {/* API Error Message */}
            {apiError && (
              <div className="bg-gradient-to-r from-red-50 to-pink-100/50 rounded-xl p-4 border border-red-200/50">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <AlertCircle size={20} className="text-red-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-red-800">API Error</h4>
                    <p className="text-red-700 text-sm">{apiError}</p>
                    <button
                      type="button"
                      onClick={() => setApiError(null)}
                      className="mt-2 text-xs px-3 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* API Error States */}
            {(typesError || flavorsError) && (
              <div className="bg-gradient-to-r from-red-50 to-pink-100/50 rounded-xl p-4 border border-red-200/50">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <AlertCircle size={20} className="text-red-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-red-800">API Connection Issues</h4>
                    <div className="space-y-2 mt-2">
                      {typesError && (
                        <div className="flex items-center justify-between">
                          <p className="text-red-700 text-sm">Product Types: {typesError}</p>
                          <button
                            type="button"
                            onClick={fetchProductTypes}
                            disabled={loadingTypes}
                            className="text-xs px-3 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors disabled:opacity-50"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                      {flavorsError && (
                        <div className="flex items-center justify-between">
                          <p className="text-red-700 text-sm">Product Flavors: {flavorsError}</p>
                          <button
                            type="button"
                            onClick={fetchProductFlavors}
                            disabled={loadingFlavors}
                            className="text-xs px-3 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors disabled:opacity-50"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Items List */}
            <div className="space-y-6">
              {items.map((item, index) => (
                <div key={item.id} className="bg-gradient-to-br from-gray-50 to-gray-100/50 rounded-xl p-6 border border-gray-200/50">
                  {/* Item Header */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-purple-100 rounded-lg">
                        <Package size={20} className="text-purple-600" />
                      </div>
                      <div>
                        <h4 className="text-lg font-semibold text-gray-900">Item {index + 1}</h4>
                        <p className="text-sm text-gray-600">Product details and configuration</p>
                      </div>
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItemRow(item.id)}
                        className="p-2 hover:bg-red-50 rounded-lg transition-colors group"
                        title="Remove this item"
                      >
                        <Trash2 size={18} className="text-red-500 group-hover:text-red-600" />
                      </button>
                    )}
                  </div>

                  {/* Basic Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">
                        Product Name *
                      </label>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateItemField(item.id, 'name', e.target.value)}
                        className={`w-full px-4 py-2.5 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 ${
                          errors[item.id]?.name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                        }`}
                        placeholder="Enter product name"
                      />
                      {errors[item.id]?.name && (
                        <p className="text-red-500 text-sm font-medium">{errors[item.id].name}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">
                        Brand *
                      </label>
                      <input
                        type="text"
                        value={item.brand}
                        onChange={(e) => updateItemField(item.id, 'brand', e.target.value)}
                        className={`w-full px-4 py-2.5 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 ${
                          errors[item.id]?.brand ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                        }`}
                        placeholder="Enter brand name"
                      />
                      {errors[item.id]?.brand && (
                        <p className="text-red-500 text-sm font-medium">{errors[item.id].brand}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">
                        Type *
                      </label>
                                             <CustomDropdown
                         value={item.type}
                         onChange={(value) => updateItemField(item.id, 'type', value)}
                         options={availableProductTypes.map(type => ({ 
                           value: type.name, 
                           label: type.name, 
                           description: type.description 
                         }))}
                         placeholder="Select type"
                         icon={<Zap size={16} />}
                         loading={loadingTypes}
                         error={!!typesError}
                         loadingText="Loading types..."
                         errorText={typesError || undefined}
                         emptyText="No product types found"
                         className="w-full"
                       />
                       {errors[item.id]?.type && (
                         <p className="text-red-500 text-sm font-medium">{errors[item.id].type}</p>
                       )}
                       {typesError && (
                        <div className="flex items-center gap-2 mt-2">
                          <p className="text-red-600 text-sm font-medium">
                            {typesError}
                          </p>
                          <button
                            type="button"
                            onClick={fetchProductTypes}
                            disabled={loadingTypes}
                            className="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded hover:bg-amber-200 transition-colors disabled:opacity-50"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                      {loadingTypes && (
                        <div className="flex items-center gap-2 mt-2">
                          <Loader2 size={16} className="animate-spin" />
                          <span className="text-sm text-gray-600">
                            {fetchProgress ? `Loading page ${fetchProgress.current}...` : 'Loading types...'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">
                        Flavour *
                      </label>
                                             <CustomDropdown
                         value={item.flavour}
                         onChange={(value) => updateItemField(item.id, 'flavour', value)}
                         options={availableProductFlavors.map(flavor => ({ 
                           value: flavor.name, 
                           label: flavor.name, 
                           description: flavor.description 
                         }))}
                         placeholder="Select flavour"
                         icon={<Droplets size={16} />}
                         loading={loadingFlavors}
                         error={!!flavorsError}
                         loadingText="Loading flavors..."
                         errorText={flavorsError || undefined}
                         emptyText="No product flavors found"
                         className="w-full"
                       />
                       {errors[item.id]?.flavour && (
                         <p className="text-red-500 text-sm font-medium">{errors[item.id].flavour}</p>
                       )}
                       {flavorsError && (
                        <div className="flex items-center gap-2 mt-2">
                          <p className="text-red-600 text-sm font-medium">
                            {flavorsError}
                          </p>
                          <button
                            type="button"
                            onClick={fetchProductFlavors}
                            disabled={loadingFlavors}
                            className="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded hover:bg-amber-200 transition-colors disabled:opacity-50"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                      {loadingFlavors && (
                        <div className="flex items-center gap-2 mt-2">
                          <Loader2 size={16} className="animate-spin" />
                          <span className="text-sm text-gray-600">
                            {flavorsFetchProgress ? `Loading page ${flavorsFetchProgress.current}...` : 'Loading flavors...'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">
                        Category *
                      </label>
                      <CustomDropdown
                        value={item.category}
                        onChange={(value) => handleCategoryChange(item.id, value)}
                        options={categoryOptions}
                        placeholder="Select category"
                                                 icon={<Package size={16} />}
                        loading={false} // No loading state for static options
                        error={false} // No error state for static options
                        emptyText="No categories found"
                        className="w-full"
                      />
                      {errors[item.id]?.category && (
                        <p className="text-red-500 text-sm font-medium">{errors[item.id].category}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">
                        Tags
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {tagOptions.map(tag => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleTagToggle(item.id, tag)}
                            className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-all duration-200 transform hover:scale-105 ${
                              item.tags.includes(tag)
                                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25'
                                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-purple-300 shadow-sm'
                            }`}
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-2 mb-6">
                    <label className="block text-sm font-semibold text-gray-700">
                      Description *
                    </label>
                    <textarea
                      value={item.description}
                      onChange={(e) => updateItemField(item.id, 'description', e.target.value)}
                      rows={3}
                      className={`w-full px-4 py-2.5 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 resize-none ${
                        errors[item.id]?.description ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                      }`}
                      placeholder="Enter product description"
                    />
                    {errors[item.id]?.description && (
                      <p className="text-red-500 text-sm font-medium">{errors[item.id].description}</p>
                    )}
                  </div>

                  {/* Size Selection */}
                  {item.category && (
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-100/50 rounded-xl p-4 border border-blue-200/50 mb-6">
                      <div className="flex items-center space-x-2 mb-4">
                        <div className="p-1.5 bg-blue-100 rounded-lg">
                          <Package size={16} className="text-blue-600" />
                        </div>
                        <h5 className="font-medium text-gray-900">Available Sizes</h5>
                      </div>
                      
                      <div className="space-y-3">
                        <label className="block text-sm font-semibold text-gray-700">
                          Select Sizes * (Multiple selection allowed)
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {sizeOptions[item.category as keyof typeof sizeOptions]?.map(size => (
                            <button
                              key={size}
                              type="button"
                              onClick={() => handleSizeToggle(item.id, size)}
                              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 transform hover:scale-105 ${
                                item.selectedSizes.includes(size)
                                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25'
                                  : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-blue-300 shadow-sm'
                              }`}
                            >
                              {size}
                            </button>
                          )) || []}
                        </div>
                        {errors[item.id]?.selectedSizes && (
                          <p className="text-red-500 text-sm font-medium mt-2">{errors[item.id].selectedSizes}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Size Variant Details */}
                  {item.variants.length > 0 && (
                    <div className="bg-gradient-to-br from-green-50 to-emerald-100/50 rounded-xl p-4 border border-green-200/50">
                      <div className="flex items-center space-x-2 mb-4">
                        <div className="p-1.5 bg-green-100 rounded-lg">
                          <Layers size={16} className="text-green-600" />
                        </div>
                        <h5 className="font-medium text-gray-900">Size Configuration</h5>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {item.variants.map((variant, variantIndex) => (
                          <div
                            key={variant.size}
                            className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border-2 border-gray-100 shadow-sm hover:shadow-md transition-all duration-200"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <div className="px-3 py-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white text-sm font-semibold rounded-lg">
                                {variant.size}
                              </div>
                            </div>
                            
                            <div className="space-y-3">
                              <div className="space-y-2">
                                <label className="block text-xs font-semibold text-gray-700">
                                  Price (₹) *
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={variant.price}
                                  onChange={(e) => handleVariantChange(item.id, variant.size, 'price', e.target.value)}
                                  className={`w-full px-3 py-2 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-green-500/20 focus:border-green-500 transition-all duration-200 ${
                                    errors[item.id]?.[`${variant.size}_price`] ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                                  }`}
                                  placeholder="0.00"
                                />
                                {errors[item.id]?.[`${variant.size}_price`] && (
                                  <p className="text-red-500 text-xs font-medium">{errors[item.id][`${variant.size}_price`]}</p>
                                )}
                              </div>

                              <div className="space-y-2">
                                <label className="block text-xs font-semibold text-gray-700">
                                  Stock Quantity *
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={variant.quantity}
                                  onChange={(e) => handleVariantChange(item.id, variant.size, 'quantity', e.target.value)}
                                  className={`w-full px-3 py-2 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-green-500/20 focus:border-green-500 transition-all duration-200 ${
                                    errors[item.id]?.[`${variant.size}_quantity`] ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                                  }`}
                                  placeholder="0"
                                />
                                {errors[item.id]?.[`${variant.size}_quantity`] && (
                                  <p className="text-red-500 text-xs font-medium">{errors[item.id][`${variant.size}_quantity`]}</p>
                                )}
                              </div>

                              <div className="space-y-2">
                                <label className="block text-xs font-semibold text-gray-700">
                                  Low Stock Threshold *
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={variant.threshold}
                                  onChange={(e) => handleVariantChange(item.id, variant.size, 'threshold', e.target.value)}
                                  className={`w-full px-3 py-2 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-green-500/20 focus:border-green-500 transition-all duration-200 ${
                                    errors[item.id]?.[`${variant.size}_threshold`] ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                                  }`}
                                  placeholder="0"
                                />
                                {errors[item.id]?.[`${variant.size}_threshold`] && (
                                  <p className="text-red-500 text-xs font-medium">{errors[item.id][`${variant.size}_threshold`]}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Form Actions */}
            <div className="flex justify-end gap-3 pt-6 border-t-2 border-gray-100">
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                className="px-6 py-2.5 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 font-semibold transition-all duration-200 transform hover:scale-105 border-2 border-transparent hover:border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !!apiError}
                className="px-6 py-2.5 bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 text-white rounded-xl hover:from-purple-700 hover:via-purple-800 hover:to-indigo-800 font-semibold transition-all duration-200 transform hover:scale-105 shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/30 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    {submissionProgress ? `Creating Items... (${submissionProgress.current}/${submissionProgress.total})` : 'Creating Items...'}
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Add {items.length} Item{items.length !== 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
});
