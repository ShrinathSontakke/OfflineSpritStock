import React, { useState, useEffect, useCallback } from 'react';
import { X, Plus, Trash2, Package, Tag, Layers, ChevronDown, Zap, Droplets, Loader2, Check, Search } from 'lucide-react';

import { authenticatedPost, updateInventoryItem } from '../utils/api';
import { Liquor, LiquorVariant, VariantSize } from '../types';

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

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (item: Omit<Liquor, 'id'>, actualId?: string) => void;
  editingItem?: Liquor | null; // Add editing item prop
}

// Custom Dropdown Component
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

const tagOptions = ['Premium', 'Imported', 'Discount', 'Fast-selling'];

interface SizeVariant {
  size: VariantSize;
  price: string;
  quantity: string;
  threshold: string;
}



// API function to add item to inventory
const addItemToInventory = async (itemData: any): Promise<any> => {
  try {
    const response = await authenticatedPost('/inventory/', itemData);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      
      // Handle specific error cases with better error message extraction
      if (response.status === 400) {
        // Extract the actual error message from various possible fields
        let errorMessage = 'Bad Request - Invalid data format';
        
        // Handle the specific backend response format with error and details
        if (errorData.error && errorData.details) {
          try {
            // Parse the details field which contains the actual error message
            const detailsStr = errorData.details;
            // Extract the user-friendly message from the details string
            const messageMatch = detailsStr.match(/string="([^"]+)"/);
            if (messageMatch && messageMatch[1]) {
              errorMessage = messageMatch[1];
            } else {
              errorMessage = errorData.error;
            }
          } catch (parseError) {
            // If parsing fails, fall back to the error field
            errorMessage = errorData.error;
          }
        } else if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else if (errorData.error) {
          errorMessage = errorData.error;
        } else if (errorData.errors) {
          // Handle validation errors object
          if (typeof errorData.errors === 'object') {
            const errorMessages = Object.entries(errorData.errors).map(([field, messages]) => {
              if (Array.isArray(messages)) {
                return `${field}: ${messages.join(', ')}`;
              }
              return `${field}: ${messages}`;
            });
            errorMessage = errorMessages.join('; ');
          } else {
            errorMessage = errorData.errors;
          }
        } else if (errorData.non_field_errors) {
          // Handle Django REST framework non-field errors
          if (Array.isArray(errorData.non_field_errors)) {
            errorMessage = errorData.non_field_errors.join('; ');
          } else {
            errorMessage = errorData.non_field_errors;
          }
        }
        
        throw new Error(errorMessage);
      } else if (response.status === 403) {
        throw new Error('You do not have permission to add Product.');
      } else if (response.status === 422) {
        // Handle validation errors with detailed field information
        let errorMessage = 'Invalid data provided. Please check your input.';
        
        if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else if (errorData.errors) {
          if (typeof errorData.errors === 'object') {
            const errorMessages = Object.entries(errorData.errors).map(([field, messages]) => {
              if (Array.isArray(messages)) {
                return `${field}: ${messages.join(', ')}`;
              }
              return `${field}: ${messages}`;
            });
            errorMessage = errorMessages.join('; ');
          } else {
            errorMessage = errorData.errors;
          }
        }
        
        throw new Error(errorMessage);
      } else if (response.status === 500) {
        throw new Error('Server error. Please try again later.');
      } else {
        // For other status codes, try to extract meaningful error message
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        
        if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else if (errorData.error) {
          errorMessage = errorData.error;
        }
        
        throw new Error(errorMessage);
      }
    }

    const responseData = await response.json();
    return responseData;
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error('Unable to connect to the server. Please check if the backend is running on http://127.0.0.1:8000');
    }
    throw error;
  }
};

export const AddItemModal: React.FC<AddItemModalProps> = React.memo(({ 
  isOpen, 
  onClose, 
  onSubmit, 
  editingItem 
}) => {
  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    type: '',
    flavour: '',
    description: '',
    category: '',
    selectedSizes: [] as VariantSize[],
    tags: [] as string[]
  });

  const [sizeVariants, setSizeVariants] = useState<Partial<Record<VariantSize, SizeVariant>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // New state for product types
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [typesError, setTypesError] = useState<string | null>(null);
  const [fetchProgress, setFetchProgress] = useState<{ current: number; total: number } | null>(null);

  // New state for product flavors
  const [productFlavors, setProductFlavors] = useState<ProductFlavor[]>([]);
  const [loadingFlavors, setLoadingFlavors] = useState(false);
  const [flavorsError, setFlavorsError] = useState<string | null>(null);
  const [flavorsFetchProgress, setFlavorsFetchProgress] = useState<{ current: number; total: number } | null>(null);

  /**
   * Fetches product types from the backend API with pagination support
   * API Endpoint: http://backend.spiritstocks.com/api/product-types/
   * 
   * Expected Response Format:
   * {
   *   "count": number,
   *   "next": string | null,
   *   "previous": string | null,
   *   "results": [
   *     {
   *       "id": number,
   *       "name": string,
   *       "description": string,
   *       "category": string,
   *       "created_at": string,
   *       "updated_at": string
   *     }
   *   ]
   * }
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
        setFetchProgress({ current: pageCount, total: pageCount }); // Will update with actual total later
        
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
      
      setFetchProgress(null); // Clear progress indicator
      setProductTypes(allProductTypes);
      setTypesError(null); // Clear any previous errors
      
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
   * API Endpoint: http://backend.spiritstocks.com/api/product-flavors/
   * 
   * Expected Response Format:
   * {
   *   "count": number,
   *   "next": string | null,
   *   "previous": string | null,
   *   "results": [
   *     {
   *       "id": number,
   *       "name": string,
   *       "description": string,
   *       "created_at": string,
   *       "updated_at": string
   *     }
   *   ]
   * }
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
        setFlavorsFetchProgress({ current: pageCount, total: pageCount }); // Will update with actual total later
        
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
      
      setFlavorsFetchProgress(null); // Clear progress indicator
      setProductFlavors(allProductFlavors);
      setFlavorsError(null); // Clear any previous errors
      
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

  // Fetch product types when modal opens
  useEffect(() => {
    if (isOpen && productTypes.length === 0 && !loadingTypes) {
      fetchProductTypes();
    }
  }, [isOpen]);

  // Fetch product flavors when modal opens
  useEffect(() => {
    if (isOpen && productFlavors.length === 0 && !loadingFlavors) {
      fetchProductFlavors();
    }
  }, [isOpen]);

  // Use API data only - no fallback data in production
  const availableProductTypes = productTypes;
  const availableProductFlavors = productFlavors;

  // Pre-populate form when editing
  React.useEffect(() => {
    if (editingItem) {
      setFormData({
        name: editingItem.name,
        brand: editingItem.brand,
        type: editingItem.type, // Keep the display name for the dropdown
        flavour: editingItem.flavour, // Keep the display name for the dropdown
        description: editingItem.description,
        category: editingItem.category,
        selectedSizes: editingItem.variants.map(v => v.size),
        tags: editingItem.tags
      });

      // Set size variants
      const variants: Partial<Record<VariantSize, SizeVariant>> = {};
      editingItem.variants.forEach(variant => {
        variants[variant.size] = {
          size: variant.size,
          price: variant.price.toString(),
          quantity: variant.quantity.toString(),
          threshold: variant.threshold.toString()
        };
      });
      setSizeVariants(variants);
    }
  }, [editingItem, availableProductTypes, availableProductFlavors]);

  const handleInputChange = useCallback((field: string, value: string | string[]) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  }, [errors]);

  const handleCategoryChange = useCallback((category: string) => {
    setFormData(prev => ({ 
      ...prev, 
      category, 
      selectedSizes: [] // Reset sizes when category changes
    }));
    setSizeVariants({} as Partial<Record<VariantSize, SizeVariant>>); // Clear size variants
    if (errors.category) {
      setErrors(prev => ({ ...prev, category: '' }));
    }
  }, [errors.category]);

  const handleSizeToggle = (size: VariantSize) => {
    const isSelected = formData.selectedSizes.includes(size);
    
    if (isSelected) {
      // Remove size
      setFormData(prev => ({
        ...prev,
        selectedSizes: prev.selectedSizes.filter(s => s !== size)
      }));
      setSizeVariants(prev => {
        const newVariants = { ...prev };
        delete newVariants[size];
        return newVariants;
      });
    } else {
      // Add size
      setFormData(prev => ({
        ...prev,
        selectedSizes: [...prev.selectedSizes, size]
      }));
      setSizeVariants(prev => ({
        ...prev,
        [size]: {
          size,
          price: '',
          quantity: '',
          threshold: ''
        }
      }));
    }
  };

  const handleSizeVariantChange = (size: VariantSize, field: keyof Omit<SizeVariant, 'size'>, value: string) => {
    setSizeVariants(prev => ({
      ...prev,
      [size]: {
        ...prev[size],
        [field]: value
      }
    }));
    
    // Clear errors for this field
    const errorKey = `${size}_${field}`;
    if (errors[errorKey]) {
      setErrors(prev => ({ ...prev, [errorKey]: '' }));
    }
  };

  const handleTagToggle = (tag: string) => {
    const newTags = formData.tags.includes(tag)
      ? formData.tags.filter(t => t !== tag)
      : [...formData.tags, tag];
    handleInputChange('tags', newTags);
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // Basic field validation
    if (!formData.name.trim()) newErrors.name = 'Product name is required';
    if (!formData.brand.trim()) newErrors.brand = 'Brand is required';
    if (!formData.type) newErrors.type = 'Type is required';
    if (!formData.flavour) newErrors.flavour = 'Flavour is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (!formData.category) newErrors.category = 'Category is required';
    if (formData.selectedSizes.length === 0) newErrors.selectedSizes = 'At least one size must be selected';
    
    // Check if product types and flavors are available
    if (availableProductTypes.length === 0 && !loadingTypes) {
      newErrors.type = 'Product types are not available. Please check your connection and try again.';
    }
    if (availableProductFlavors.length === 0 && !loadingFlavors) {
      newErrors.flavour = 'Product flavors are not available. Please check your connection and try again.';
    }

    // Size variant validation
    formData.selectedSizes.forEach(size => {
      const variant = sizeVariants[size];
      if (!variant) return;

      // Price validation
      if (!variant.price.trim() || parseFloat(variant.price) <= 0 || isNaN(parseFloat(variant.price))) {
        newErrors[`${size}_price`] = 'Valid price is required';
      }
      
      // Quantity validation
      if (!variant.quantity.trim() || parseInt(variant.quantity) < 0 || isNaN(parseInt(variant.quantity))) {
        newErrors[`${size}_quantity`] = 'Valid quantity is required';
      }
      
      // Threshold validation
      if (!variant.threshold.trim() || parseInt(variant.threshold) < 0 || isNaN(parseInt(variant.threshold))) {
        newErrors[`${size}_threshold`] = 'Valid threshold is required';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };



  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    // This function now uses the complete API response data to update the inventory
    // instead of just the form data, ensuring data consistency with the server

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {

      
      // Create variants from size data
      const newVariants: LiquorVariant[] = formData.selectedSizes.map(size => ({
        size,
        price: parseFloat(sizeVariants[size]?.price || '0'),
        quantity: parseInt(sizeVariants[size]?.quantity || '0'),
        threshold: parseInt(sizeVariants[size]?.threshold || '0')
      }));

      // Prepare API data with category-specific logic
      let typeId = availableProductTypes.find(t => t.name === formData.type)?.id || 1;
      let flavorId = availableProductFlavors.find(f => f.name === formData.flavour)?.id || 1;
      
      // Category-specific type_id and flavor_id logic
      // For Beer category: use hardcoded IDs only for NEW items, respect user selection for UPDATES
      if (formData.category === 'Beer') {
        if (!editingItem) {
          // For new Beer items, use hardcoded IDs
          typeId = 14; // Beer uses type_id 14
          flavorId = 2; // Beer uses flavor_id 2
        } else {
          // For updating Beer items, respect the user's selection
          const selectedType = availableProductTypes.find(t => t.name === formData.type);
          const selectedFlavor = availableProductFlavors.find(f => f.name === formData.flavour);
          
          if (selectedType) {
            typeId = selectedType.id;
          } else {
            typeId = 14;
          }
          
          if (selectedFlavor) {
            flavorId = selectedFlavor.id;
          } else {
            flavorId = 2;
          }
        }
      }
      
              const apiData = {
          product: formData.name.trim(),
          description: formData.description.trim(),
          category: formData.category,
          brand: formData.brand.trim(),
          tags: formData.tags,
          image: null, // API expects null for image
          type_id: typeId,
          flavor_id: flavorId,
          variants: newVariants.map(variant => ({
            size: variant.size,
            price: variant.price.toFixed(2),
            stock: variant.quantity,
            value: (variant.quantity * variant.price).toFixed(2),
            threshold: variant.threshold
          }))
        };
        


      // Validate that we have valid type_id and flavor_id (only for non-Beer categories)
      if (formData.category !== 'Beer') {
        const selectedType = availableProductTypes.find(t => t.name === formData.type);
        const selectedFlavor = availableProductFlavors.find(f => f.name === formData.flavour);
        
        if (!selectedType) {
          throw new Error(`Product type "${formData.type}" not found in available types. Please try refreshing the form.`);
        }
        
        if (!selectedFlavor) {
          throw new Error(`Product flavor "${formData.flavour}" not found in available flavors. Please try refreshing the form.`);
        }
      }



      if (editingItem) {
        // Update existing item via PUT API
        const response = await updateInventoryItem(editingItem.id, apiData);
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          
          if (response.status === 404) {
            throw new Error('Item not found. It may have been deleted.');
          } else if (response.status === 403) {
            throw new Error('You do not have permission to update this item.');
          } else if (response.status === 400) {
            // Extract the actual error message from various possible fields
            let errorMessage = 'Bad Request - Invalid data format';
            
            // Handle the specific backend response format with error and details
            if (errorData.error && errorData.details) {
              try {
                // Parse the details field which contains the actual error message
                const detailsStr = errorData.details;
                // Extract the user-friendly message from the details string
                const messageMatch = detailsStr.match(/string="([^"]+)"/);
                if (messageMatch && messageMatch[1]) {
                  errorMessage = messageMatch[1];
                } else {
                  errorMessage = errorData.error;
                }
              } catch (parseError) {
                // If parsing fails, fall back to the error field
                errorMessage = errorData.error;
              }
            } else if (errorData.detail) {
              errorMessage = errorData.detail;
            } else if (errorData.message) {
              errorMessage = errorData.message;
            } else if (errorData.error) {
              errorMessage = errorData.error;
            } else if (errorData.errors) {
              // Handle validation errors object
              if (typeof errorData.errors === 'object') {
                const errorMessages = Object.entries(errorData.errors).map(([field, messages]) => {
                  if (Array.isArray(messages)) {
                    return `${field}: ${messages.join(', ')}`;
                  }
                  return `${field}: ${messages}`;
                });
                errorMessage = errorMessages.join('; ');
              } else {
                errorMessage = errorData.errors;
              }
            } else if (errorData.non_field_errors) {
              // Handle Django REST framework non-field errors
              if (Array.isArray(errorData.non_field_errors)) {
                errorMessage = errorData.non_field_errors.join('; ');
              } else {
                errorMessage = errorData.non_field_errors;
              }
            }
            
            throw new Error(errorMessage);
          } else if (response.status === 422) {
            // Handle validation errors with detailed field information
            let errorMessage = 'Invalid data provided. Please check your input.';
            
            if (errorData.detail) {
              errorMessage = errorData.detail;
            } else if (errorData.message) {
              errorMessage = errorData.message;
            } else if (errorData.errors) {
              if (typeof errorData.errors === 'object') {
                const errorMessages = Object.entries(errorData.errors).map(([field, messages]) => {
                  if (Array.isArray(messages)) {
                    return `${field}: ${messages.join(', ')}`;
                  }
                  return `${field}: ${messages}`;
                });
                errorMessage = errorMessages.join('; ');
              } else {
                errorMessage = errorData.errors;
              }
            }
            
            throw new Error(errorMessage);
          } else if (response.status === 500) {
            throw new Error('Server error. Please try again later.');
          } else {
            // For other status codes, try to extract meaningful error message
            let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
            
            if (errorData.detail) {
              errorMessage = errorData.detail;
            } else if (errorData.message) {
              errorMessage = errorData.message;
            } else if (errorData.error) {
              errorMessage = errorData.error;
            }
            
            throw new Error(errorMessage);
          }
        }
        
        setSubmitSuccess('Product updated successfully!');
        
        // For updates, we'll use the form data since the update API might not return the full updated data
        // But we can try to parse the response if it contains data
        let apiProductData = null;
        try {
          if (response.ok) {
            const responseData = await response.json();
            apiProductData = responseData.data || responseData;

          }
        } catch (error) {

        }
        
        // Transform API response to match our Liquor interface, with fallback to form data
        const updatedProduct: Omit<Liquor, 'id'> = {
          name: apiProductData?.product || apiProductData?.name || formData.name.trim(),
          brand: apiProductData?.brand || formData.brand.trim(),
          type: apiProductData?.type?.name || formData.type,
          flavour: apiProductData?.flavor?.name || formData.flavour,
          description: apiProductData?.description || formData.description.trim(),
          category: apiProductData?.category || formData.category,
          image: apiProductData?.image || editingItem.image,
          variants: apiProductData?.variants?.map((variant: any) => ({
            size: variant.size,
            price: typeof variant.price === 'string' ? parseFloat(variant.price) : variant.price,
            quantity: variant.stock || variant.quantity || 0,
            threshold: variant.threshold || 0
          })) || newVariants,
          tags: apiProductData?.tags || formData.tags
        };
        

        
        // Submit the updated product data
        onSubmit(updatedProduct);
        
        // Close modal after a short delay to show success message
        setTimeout(() => {
          handleClose();
        }, 1500);
        
        return; // Exit early to prevent double handleClose()
      } else {
        // For new items, create a temporary item first for immediate UI feedback
        const tempProduct: Omit<Liquor, 'id'> = {
          name: formData.name.trim(),
          brand: formData.brand.trim(),
          type: formData.type,
          flavour: formData.flavour,
          description: formData.description.trim(),
          category: formData.category,
          image: "https://images.pexels.com/photos/602750/pexels-photo-602750.jpeg?auto=compress&cs=tinysrgb&w=80&h=80&fit=crop",
          variants: newVariants,
          tags: formData.tags
        };
        
        // Add temporary item to inventory immediately for instant feedback
        onSubmit(tempProduct);
        
        // Now make the API call to get the real data
        const response = await addItemToInventory(apiData);
        
        setSubmitSuccess('Product added successfully!');
        
        // Use the complete API response data instead of form data
        // This ensures we display exactly what the server has stored
        const apiProductData = response.data;
        
        // Validate that we have the required data from API
        if (!apiProductData) {
          throw new Error('API response missing product data');
        }
        
        // Transform API response to match our Liquor interface
        const completeProduct: Omit<Liquor, 'id'> = {
          name: apiProductData.product || apiProductData.name || formData.name.trim(),
          brand: apiProductData.brand || formData.brand.trim(),
          type: apiProductData.type?.name || formData.type,
          flavour: apiProductData.flavor?.name || formData.flavour,
          description: apiProductData.description || formData.description.trim(),
          category: apiProductData.category || formData.category,
          image: apiProductData.image || "https://images.pexels.com/photos/602750/pexels-photo-602750.jpeg?auto=compress&cs=tinysrgb&w=80&h=80&fit=crop",
          variants: apiProductData.variants?.map((variant: any) => ({
            size: variant.size,
            price: typeof variant.price === 'string' ? parseFloat(variant.price) : variant.price,
            quantity: variant.stock || variant.quantity || 0,
            threshold: variant.threshold || 0
          })) || newVariants,
          tags: apiProductData.tags || formData.tags
        };
        

        
        // Extract the actual ID from the API response for proper tracking
        const actualId = apiProductData.id?.toString();
        if (!actualId) {
          // API response missing ID field, using temporary ID
        }
        
        // Submit the complete product data from API response to replace the temporary item
        onSubmit(completeProduct, actualId);
        
        // Close modal after a short delay to show success message
        setTimeout(() => {
          handleClose();
        }, 1500);
        
        return; // Exit early to prevent double handleClose()
      }

    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to add item. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    // Reset all form data
    setFormData({
      name: '',
      brand: '',
      type: '',
      flavour: '',
      description: '',
      category: '',
      selectedSizes: [],
      tags: []
    });
    setSizeVariants({});
    setErrors({});
    setSubmitError(null);
    setSubmitSuccess(null);
    setIsSubmitting(false);
    onClose();
  };

  const availableSizes = formData.category ? sizeOptions[formData.category as keyof typeof sizeOptions] || [] : [];
  const isEditing = !!editingItem;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Enhanced Header */}
        <div className="bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Package size={22} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold">
                  {isEditing ? 'Edit Product' : 'Add New Product'}
                </h2>
                {isEditing ? (
                  <p className="text-purple-100 mt-1 text-sm font-medium">
                    Editing: {editingItem.name}
                  </p>
                ) : (
                  <p className="text-purple-100 mt-1 text-sm">
                    Create a new product in your inventory
                  </p>
                )}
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

        {/* Enhanced Form */}
        <div className="overflow-y-auto max-h-[calc(90vh-100px)]">
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Data Availability Warning */}
            {(availableProductTypes.length === 0 || availableProductFlavors.length === 0) && (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6">
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-red-100 rounded-lg">
                    <X size={16} className="text-red-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-red-800">Required Data Unavailable</h4>
                    <p className="text-red-700 text-sm mt-1">
                      {availableProductTypes.length === 0 && availableProductFlavors.length === 0 
                        ? 'Product types and flavors are not available. Please check your connection and try again.'
                        : availableProductTypes.length === 0 
                        ? 'Product types are not available. Please check your connection and try again.'
                        : 'Product flavors are not available. Please check your connection and try again.'
                      }
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Basic Information Section */}
            <div className="bg-gradient-to-br from-gray-50 to-gray-100/50 rounded-xl p-5 border border-gray-200/50">
              <div className="flex items-center space-x-2 mb-5">
                <div className="p-1.5 bg-purple-100 rounded-lg">
                  <Layers size={16} className="text-purple-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Basic Information</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className={`w-full px-4 py-2.5 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 ${
                      errors.name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                    }`}
                    placeholder="Enter product name"
                  />
                  {errors.name && <p className="text-red-500 text-sm font-medium">{errors.name}</p>}
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">
                    Brand *
                  </label>
                  <input
                    type="text"
                    value={formData.brand}
                    onChange={(e) => handleInputChange('brand', e.target.value)}
                    className={`w-full px-4 py-2.5 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 ${
                      errors.brand ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                    }`}
                    placeholder="Enter brand name"
                  />
                  {errors.brand && <p className="text-red-500 text-sm font-medium">{errors.brand}</p>}
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">
                    Type *
                  </label>
                  <CustomDropdown
                    value={formData.type}
                    onChange={(value) => handleInputChange('type', value)}
                    options={availableProductTypes.map(type => ({
                      value: type.name,
                      label: type.name,
                      description: type.description
                    }))}
                    placeholder="Select type"
                    icon={<Zap size={16} />}
                    loading={loadingTypes}
                    error={!!typesError}
                    loadingText={fetchProgress ? `Loading page ${fetchProgress.current}...` : 'Loading types...'}
                    errorText="Error loading types"
                    emptyText="No types available. Please check your connection and try again."
                    className={errors.type ? 'border-red-400' : ''}
                  />
                  {errors.type && <p className="text-red-500 text-sm font-medium">{errors.type}</p>}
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
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">
                    Flavour *
                  </label>
                  <CustomDropdown
                    value={formData.flavour}
                    onChange={(value) => handleInputChange('flavour', value)}
                    options={availableProductFlavors.map(flavor => ({
                      value: flavor.name,
                      label: flavor.name,
                      description: flavor.description
                    }))}
                    placeholder="Select flavour"
                    icon={<Droplets size={16} />}
                    loading={loadingFlavors}
                    error={!!flavorsError}
                    loadingText={flavorsFetchProgress ? `Loading page ${flavorsFetchProgress.current}...` : 'Loading flavors...'}
                    errorText="Error loading flavors"
                    emptyText="No flavors available. Please check your connection and try again."
                    className={errors.flavour ? 'border-red-400' : ''}
                  />
                  {errors.flavour && <p className="text-red-500 text-sm font-medium">{errors.flavour}</p>}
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
                </div>
              </div>

              <div className="mt-5 space-y-2">
                <label className="block text-sm font-semibold text-gray-700">
                  Description *
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  rows={3}
                  className={`w-full px-4 py-2.5 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 resize-none ${
                    errors.description ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                  }`}
                  placeholder="Enter product description"
                />
                {errors.description && <p className="text-red-500 text-sm font-medium">{errors.description}</p>}
              </div>

              <div className="mt-5 space-y-2">
                <label className="block text-sm font-semibold text-gray-700">
                  Category *
                </label>
                <CustomDropdown
                  value={formData.category}
                  onChange={handleCategoryChange}
                  options={categoryOptions}
                  placeholder="Select category"
                  icon={<Package size={16} />}
                  error={!!errors.category}
                  className={errors.category ? 'border-red-400' : ''}
                />
                {errors.category && <p className="text-red-500 text-sm font-medium">{errors.category}</p>}
              </div>
            </div>

            {/* Size Selection */}
            {formData.category && (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-100/50 rounded-xl p-5 border border-blue-200/50">
                <div className="flex items-center space-x-2 mb-5">
                  <div className="p-1.5 bg-blue-100 rounded-lg">
                    <Package size={16} className="text-blue-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">Available Sizes</h3>
                </div>
                
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-gray-700">
                    Select Sizes * (Multiple selection allowed)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {availableSizes.map(size => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => handleSizeToggle(size as VariantSize)}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 transform hover:scale-105 ${
                          formData.selectedSizes.includes(size as VariantSize)
                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25'
                            : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-purple-300 shadow-sm'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                  {errors.selectedSizes && <p className="text-red-500 text-sm font-medium mt-2">{errors.selectedSizes}</p>}
                </div>
              </div>
            )}

            {/* Size Variant Details */}
            {formData.selectedSizes.length > 0 && (
              <div className="bg-gradient-to-br from-green-50 to-emerald-100/50 rounded-xl p-5 border border-green-200/50">
                <div className="flex items-center space-x-2 mb-5">
                  <div className="p-1.5 bg-green-100 rounded-lg">
                    <Layers size={16} className="text-green-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">Size Configuration</h3>
                </div>
                
                <div className="space-y-4">
                  {formData.selectedSizes.map(size => (
                    <div
                      key={size}
                      className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border-2 border-gray-100 shadow-sm hover:shadow-md transition-all duration-200"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <div className="px-3 py-1 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-semibold rounded-lg">
                            {size}
                          </div>
                          <h4 className="font-semibold text-gray-900">Size Configuration</h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSizeToggle(size)}
                          className="p-2 hover:bg-red-50 rounded-lg transition-all duration-200 group"
                        >
                          <Trash2 size={16} className="text-red-500 group-hover:scale-110 transition-transform" />
                        </button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-gray-700">
                            Price (₹) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={sizeVariants[size]?.price || ''}
                            onChange={(e) => handleSizeVariantChange(size, 'price', e.target.value)}
                            className={`w-full px-3 py-2 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-green-500/20 focus:border-green-500 transition-all duration-200 ${
                              errors[`${size}_price`] ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                            }`}
                            placeholder="0.00"
                          />
                          {errors[`${size}_price`] && (
                            <p className="text-red-500 text-sm font-medium">{errors[`${size}_price`]}</p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-gray-700">
                            Stock Quantity *
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={sizeVariants[size]?.quantity || ''}
                            onChange={(e) => handleSizeVariantChange(size, 'quantity', e.target.value)}
                            className={`w-full px-3 py-2 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-green-500/20 focus:border-green-500 transition-all duration-200 ${
                              errors[`${size}_quantity`] ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                            }`}
                            placeholder="0"
                          />
                          {errors[`${size}_quantity`] && (
                            <p className="text-red-500 text-sm font-medium">{errors[`${size}_quantity`]}</p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-gray-700">
                            Low Stock Threshold *
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={sizeVariants[size]?.threshold || ''}
                            onChange={(e) => handleSizeVariantChange(size, 'threshold', e.target.value)}
                            className={`w-full px-3 py-2 border-2 rounded-xl bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-3 focus:ring-green-500/20 focus:border-green-500 transition-all duration-200 ${
                              errors[`${size}_threshold`] ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'
                            }`}
                            placeholder="0"
                          />
                          {errors[`${size}_threshold`] && (
                            <p className="text-red-500 text-sm font-medium">{errors[`${size}_threshold`]}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tags Section */}
            <div className="bg-gradient-to-br from-amber-50 to-orange-100/50 rounded-xl p-5 border border-amber-200/50">
              <div className="flex items-center space-x-2 mb-5">
                <div className="p-1.5 bg-amber-100 rounded-lg">
                  <Tag size={16} className="text-amber-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Product Tags</h3>
              </div>
              
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-gray-700">
                  Select Tags (Optional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {tagOptions.map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTagToggle(tag)}
                      className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-all duration-200 transform hover:scale-105 ${
                        formData.tags.includes(tag)
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25'
                          : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-amber-300 shadow-sm'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Success Display */}
            {submitSuccess && (
              <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-green-100 rounded-lg">
                    <Check size={16} className="text-green-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-green-800">Success!</h4>
                    <p className="text-green-700 text-sm mt-1">{submitSuccess}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Error Display */}
            {submitError && (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-red-100 rounded-lg">
                    <X size={16} className="text-red-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-red-800">
                      {isEditing ? 'Error Updating Product' : 'Error Adding Product'}
                    </h4>
                    <p className="text-red-700 text-sm mt-1">{submitError}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Enhanced Submit Buttons */}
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
                disabled={isSubmitting || availableProductTypes.length === 0 || availableProductFlavors.length === 0}
                className="px-6 py-2.5 bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 text-white rounded-xl hover:from-purple-700 hover:via-purple-800 hover:to-indigo-800 font-semibold transition-all duration-200 transform hover:scale-105 shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/30 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    {submitSuccess ? 'Success!' : (isEditing ? 'Updating Product...' : 'Adding Product...')}
                  </>
                ) : availableProductTypes.length === 0 || availableProductFlavors.length === 0 ? (
                  <>
                    <X size={16} />
                    Data Not Available
                  </>
                ) : (
                  <>
                    <Plus size={16} />
                    {isEditing ? 'Update Product' : 'Add Product'}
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
