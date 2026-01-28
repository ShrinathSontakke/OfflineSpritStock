import React, { useState } from 'react';
import { ChevronDown, Check, Search, Loader2 } from 'lucide-react';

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

export default CustomDropdown;
