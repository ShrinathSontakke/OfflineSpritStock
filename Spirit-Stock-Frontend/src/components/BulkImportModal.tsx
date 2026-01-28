import React, { useState, useCallback } from 'react';
import { X, Upload, FileText, CheckCircle, AlertCircle, Download, Eye, Trash2, Loader2, ChevronDown, ChevronUp, Package, Tag, Zap, Droplets, Layers } from 'lucide-react';

export interface BulkImportItem {
  id: string;
  name: string;
  brand: string;
  type: string;
  flavour: string;
  description: string;
  category: string;
  tags: string[];
  variants: {
    size: string;
    price: number;
    quantity: number;
    threshold: number;
  }[];
  status: 'pending' | 'validating' | 'valid' | 'invalid' | 'importing' | 'success' | 'error';
  errors?: string[];
}

export interface BulkImportResult {
  totalItems: number;
  successful: number;
  failed: number;
  skipped: number;
  errors: Array<{
    row: number;
    item: string;
    errors: string[];
  }>;
}

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (results: BulkImportResult[]) => void;
  existingInventory: any[];
}

// Sample data for demonstration
const sampleBulkData: BulkImportItem[] = [
  {
    id: '1',
    name: 'Glenfiddich Single Malt',
    brand: 'Glenfiddich',
    type: 'Whiskey',
    flavour: 'Original',
    description: 'Aged 12 Years Premium Scotch Whisky',
    category: 'Liquor',
    tags: ['Premium', 'Imported'],
    variants: [
      { size: '2L', price: 2200, quantity: 5, threshold: 2 },
      { size: 'L', price: 1100, quantity: 10, threshold: 3 }
    ],
    status: 'valid'
  },
  {
    id: '2',
    name: 'Heineken Lager',
    brand: 'Heineken',
    type: 'Beer',
    flavour: 'Original',
    description: 'Premium Dutch Lager Beer',
    category: 'Beer',
    tags: ['Imported', 'Fast-selling'],
    variants: [
      { size: '650', price: 120, quantity: 25, threshold: 5 }
    ],
    status: 'valid'
  },
  {
    id: '3',
    name: 'Royal Challenge',
    brand: 'Royal Challenge',
    type: 'Whiskey',
    flavour: 'Original',
    description: 'Premium Indian Whiskey',
    category: 'Country Liquor',
    tags: ['Premium'],
    variants: [
      { size: 'F', price: 450, quantity: 15, threshold: 3 }
    ],
    status: 'invalid',
    errors: ['Invalid product type for Country Liquor category']
  }
];

export const BulkImportModal: React.FC<BulkImportModalProps> = React.memo(({ 
  isOpen, 
  onClose, 
  onImportComplete, 
  existingInventory 
}) => {
  const [currentStep, setCurrentStep] = useState<'upload' | 'validate' | 'import' | 'complete'>('upload');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [importData, setImportData] = useState<BulkImportItem[]>(sampleBulkData);
  const [importProgress, setImportProgress] = useState(0);
  const [isImporting, setIsImporting] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set(sampleBulkData.map(item => item.id)));

  const handleFileUpload = useCallback((file: File) => {
    setUploadedFile(file);
    setCurrentStep('validate');
  }, []);

  const handleValidation = useCallback(() => {
    setCurrentStep('import');
  }, []);

  const handleImport = useCallback(async () => {
    setIsImporting(true);
    
    for (let i = 0; i <= 100; i += 10) {
      setImportProgress(i);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    
    setIsImporting(false);
    setCurrentStep('complete');
  }, []);

  const toggleItemExpansion = useCallback((itemId: string) => {
    setExpandedItems(prev => ({
      ...prev,
      [itemId]: !prev[itemId]
    }));
  }, []);

  const toggleItemSelection = useCallback((itemId: string) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  }, []);

  const toggleAllItems = useCallback(() => {
    if (selectedItems.size === importData.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(importData.map(item => item.id)));
    }
  }, [importData, selectedItems]);

  const getStatusIcon = (status: BulkImportItem['status']) => {
    switch (status) {
      case 'valid':
        return <CheckCircle size={16} className="text-green-500" />;
      case 'invalid':
        return <AlertCircle size={16} className="text-red-500" />;
      case 'pending':
        return <Loader2 size={16} className="text-gray-400 animate-spin" />;
      case 'importing':
        return <Loader2 size={16} className="text-blue-500 animate-spin" />;
      case 'success':
        return <CheckCircle size={16} className="text-green-600" />;
      case 'error':
        return <AlertCircle size={16} className="text-red-600" />;
      default:
        return <Package size={16} className="text-gray-400" />;
    }
  };

  const getStatusColor = (status: BulkImportItem['status']) => {
    switch (status) {
      case 'valid':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'invalid':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'pending':
        return 'bg-gray-50 text-gray-700 border-gray-200';
      case 'importing':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'success':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'error':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const handleClose = () => {
    setCurrentStep('upload');
    setUploadedFile(null);
    setImportData(sampleBulkData);
    setImportProgress(0);
    setIsImporting(false);
    setExpandedItems({});
    setSelectedItems(new Set(sampleBulkData.map(item => item.id)));
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden border border-gray-100">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Upload size={22} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Bulk Import Inventory</h2>
                <p className="text-purple-100 mt-1 text-sm">
                  Import multiple products from CSV or Excel files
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

        {/* Step Indicator */}
        <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-center space-x-8">
            {[
              { key: 'upload', label: 'Upload File', icon: Upload },
              { key: 'validate', label: 'Validate Data', icon: FileText },
              { key: 'import', label: 'Import Items', icon: Package },
              { key: 'complete', label: 'Complete', icon: CheckCircle }
            ].map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStep === step.key;
              const isCompleted = ['validate', 'import', 'complete'].includes(currentStep) && index < 3;
              
              return (
                <div key={step.key} className="flex items-center space-x-3">
                  <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-200 ${
                    isActive 
                      ? 'border-purple-500 bg-purple-500 text-white' 
                      : isCompleted
                      ? 'border-green-500 bg-green-500 text-white'
                      : 'border-gray-300 bg-white text-gray-400'
                  }`}>
                    {isCompleted ? (
                      <CheckCircle size={20} />
                    ) : (
                      <Icon size={20} />
                    )}
                  </div>
                  <div className="text-center">
                    <div className={`text-sm font-medium ${
                      isActive ? 'text-purple-700' : isCompleted ? 'text-green-700' : 'text-gray-500'
                    }`}>
                      {step.label}
                    </div>
                  </div>
                  {index < 3 && (
                    <div className={`w-16 h-0.5 ${
                      isCompleted ? 'bg-green-300' : 'bg-gray-200'
                    }`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Content Area */}
        <div className="overflow-y-auto max-h-[calc(90vh-200px)]">
          {currentStep === 'upload' && (
            <div className="p-6 space-y-6">
              {/* File Upload Section */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-100/50 rounded-xl p-6 border border-blue-200/50">
                <div className="flex items-center space-x-3 mb-6">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Upload size={20} className="text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Upload Your File</h3>
                    <p className="text-gray-600 text-sm">Supported formats: CSV, Excel (.xlsx, .xls)</p>
                  </div>
                </div>

                {/* File Upload Area */}
                <div className="border-2 border-dashed border-blue-300 rounded-xl p-8 text-center hover:border-blue-400 transition-colors cursor-pointer bg-white/50">
                  <Upload size={48} className="mx-auto text-blue-400 mb-4" />
                  <h4 className="text-lg font-semibold text-gray-900 mb-2">
                    Drop your file here or click to browse
                  </h4>
                  <p className="text-gray-600 text-sm mb-4">
                    Maximum file size: 10MB
                  </p>
                  <button className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium">
                    Choose File
                  </button>
                </div>

                {/* Template Download */}
                <div className="mt-6 p-4 bg-white rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="font-medium text-gray-900">Need a template?</h5>
                      <p className="text-sm text-gray-600">Download our CSV template to ensure proper formatting</p>
                    </div>
                    <button className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
                      <Download size={16} />
                      <span>Download Template</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Instructions */}
              <div className="bg-gradient-to-br from-amber-50 to-orange-100/50 rounded-xl p-6 border border-amber-200/50">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2 bg-amber-100 rounded-lg">
                    <FileText size={20} className="text-amber-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">File Format Requirements</h3>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Required Columns:</h4>
                    <ul className="space-y-1 text-gray-600">
                      <li>• Product Name</li>
                      <li>• Brand</li>
                      <li>• Category</li>
                      <li>• Type</li>
                      <li>• Flavour</li>
                      <li>• Description</li>
                      <li>• Size</li>
                      <li>• Price</li>
                      <li>• Quantity</li>
                      <li>• Threshold</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Optional Columns:</h4>
                    <ul className="space-y-1 text-gray-600">
                      <li>• Tags (comma-separated)</li>
                      <li>• Image URL</li>
                      <li>• Notes</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {currentStep === 'validate' && (
            <div className="p-6 space-y-6">
              {/* Validation Summary */}
              <div className="bg-gradient-to-br from-green-50 to-emerald-100/50 rounded-xl p-6 border border-green-200/50">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <CheckCircle size={20} className="text-green-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">Data Validation Complete</h3>
                      <p className="text-gray-600 text-sm">Review the items below before proceeding</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-green-600">
                      {importData.filter(item => item.status === 'valid').length}
                    </div>
                    <div className="text-sm text-gray-600">Valid Items</div>
                  </div>
                </div>

                {/* Validation Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-white rounded-lg p-4 text-center border border-gray-200">
                    <div className="text-2xl font-bold text-gray-900">{importData.length}</div>
                    <div className="text-sm text-gray-600">Total Items</div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200">
                    <div className="text-2xl font-bold text-green-600">
                      {importData.filter(item => item.status === 'valid').length}
                    </div>
                    <div className="text-sm text-green-600">Valid</div>
                  </div>
                  <div className="bg-red-50 rounded-lg p-4 text-center border border-red-200">
                    <div className="text-2xl font-bold text-red-600">
                      {importData.filter(item => item.status === 'invalid').length}
                    </div>
                    <div className="text-sm text-red-600">Invalid</div>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-200">
                    <div className="text-2xl font-bold text-blue-600">
                      {importData.filter(item => item.status === 'pending').length}
                    </div>
                    <div className="text-sm text-blue-600">Pending</div>
                  </div>
                </div>
              </div>

              {/* Item Selection Controls */}
              <div className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      checked={selectedItems.size === importData.length}
                      onChange={toggleAllItems}
                      className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                    />
                    <span className="font-medium text-gray-900">
                      Select All ({selectedItems.size} of {importData.length})
                    </span>
                  </div>
                  <div className="text-sm text-gray-600">
                    {selectedItems.size} items selected for import
                  </div>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-3">
                {importData.map((item) => (
                  <div key={item.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    {/* Item Header */}
                    <div className="p-4 border-b border-gray-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <input
                            type="checkbox"
                            checked={selectedItems.has(item.id)}
                            onChange={() => toggleItemSelection(item.id)}
                            className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                          />
                          <div className="flex items-center space-x-3">
                            {getStatusIcon(item.status)}
                            <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(item.status)}`}>
                              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                            </span>
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900">{item.name}</h4>
                            <p className="text-sm text-gray-600">{item.brand} • {item.category}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => toggleItemExpansion(item.id)}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                          >
                            {expandedItems[item.id] ? (
                              <ChevronUp size={16} className="text-gray-600" />
                            ) : (
                              <ChevronDown size={16} className="text-gray-600" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Item Details */}
                    {expandedItems[item.id] && (
                      <div className="p-4 bg-gray-50 border-t border-gray-100">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <h5 className="font-medium text-gray-900 mb-2">Product Details</h5>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-gray-600">Type:</span>
                                <span className="text-gray-900">{item.type}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Flavour:</span>
                                <span className="text-gray-900">{item.flavour}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Description:</span>
                                <span className="text-gray-900">{item.description}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Tags:</span>
                                <span className="text-gray-900">{item.tags.join(', ')}</span>
                              </div>
                            </div>
                          </div>
                          <div>
                            <h5 className="font-medium text-gray-900 mb-2">Variants</h5>
                            <div className="space-y-2">
                              {item.variants.map((variant, index) => (
                                <div key={index} className="bg-white rounded-lg p-3 border border-gray-200">
                                  <div className="flex justify-between text-sm">
                                    <span className="text-gray-600">Size {variant.size}:</span>
                                    <span className="text-gray-900">
                                      ₹{variant.price} × {variant.quantity} (Threshold: {variant.threshold})
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Error Display */}
                        {item.errors && item.errors.length > 0 && (
                          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                            <div className="flex items-center space-x-2 mb-2">
                              <AlertCircle size={16} className="text-red-500" />
                              <span className="font-medium text-red-800">Validation Errors</span>
                            </div>
                            <ul className="space-y-1">
                              {item.errors.map((error, index) => (
                                <li key={index} className="text-sm text-red-700">• {error}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentStep === 'import' && (
            <div className="p-6 space-y-6">
              {/* Import Progress */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-100/50 rounded-xl p-6 border border-blue-200/50">
                <div className="flex items-center space-x-3 mb-6">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Loader2 size={20} className="text-blue-600 animate-spin" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Importing Items</h3>
                    <p className="text-gray-600 text-sm">Please wait while we process your items</p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-sm text-gray-600 mb-2">
                    <span>Progress</span>
                    <span>{importProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-purple-600 h-3 rounded-full transition-all duration-300"
                      style={{ width: `${importProgress}%` }}
                    />
                  </div>
                </div>

                {/* Progress Details */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white rounded-lg p-4 text-center border border-gray-200">
                    <div className="text-2xl font-bold text-blue-600">
                      {Math.floor((importProgress / 100) * importData.length)}
                    </div>
                    <div className="text-sm text-blue-600">Processed</div>
                  </div>
                  <div className="bg-white rounded-lg p-4 text-center border border-gray-200">
                    <div className="text-2xl font-bold text-green-600">
                      {Math.floor((importProgress / 100) * importData.filter(item => item.status === 'valid').length)}
                    </div>
                    <div className="text-sm text-green-600">Successful</div>
                  </div>
                  <div className="bg-white rounded-lg p-4 text-center border border-gray-200">
                    <div className="text-2xl font-bold text-gray-600">
                      {importData.length - Math.floor((importProgress / 100) * importData.length)}
                    </div>
                    <div className="text-sm text-gray-600">Remaining</div>
                  </div>
                </div>
              </div>

              {/* Current Item Status */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h4 className="font-medium text-gray-900 mb-4">Current Item Status</h4>
                <div className="space-y-3">
                  {importData.map((item, index) => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(item.status)}
                        <div>
                          <div className="font-medium text-gray-900">{item.name}</div>
                          <div className="text-sm text-gray-600">{item.brand}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(item.status)}`}>
                          {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          Item {index + 1} of {importData.length}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {currentStep === 'complete' && (
            <div className="p-6 space-y-6">
              {/* Import Results */}
              <div className="bg-gradient-to-br from-green-50 to-emerald-100/50 rounded-xl p-6 border border-green-200/50">
                <div className="flex items-center space-x-3 mb-6">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <CheckCircle size={20} className="text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Import Complete!</h3>
                    <p className="text-gray-600 text-sm">Your inventory has been successfully updated</p>
                  </div>
                </div>

                {/* Results Summary */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-white rounded-lg p-4 text-center border border-gray-200">
                    <div className="text-2xl font-bold text-gray-900">{importData.length}</div>
                    <div className="text-sm text-gray-600">Total Items</div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200">
                    <div className="text-2xl font-bold text-green-600">
                      {importData.filter(item => item.status === 'success').length}
                    </div>
                    <div className="text-sm text-green-600">Successfully Imported</div>
                  </div>
                  <div className="bg-yellow-50 rounded-lg p-4 text-center border border-yellow-200">
                    <div className="text-2xl font-bold text-yellow-600">
                      {importData.filter(item => item.status === 'error').length}
                    </div>
                    <div className="text-sm text-yellow-600">Failed</div>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-200">
                    <div className="text-2xl font-bold text-blue-600">
                      {importData.filter(item => item.status === 'success').length}
                    </div>
                    <div className="text-sm text-blue-600">New Products</div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-center space-x-4">
                  <button
                    onClick={() => setCurrentStep('upload')}
                    className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
                  >
                    Import Another File
                  </button>
                  <button
                    onClick={handleClose}
                    className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                  >
                    View Inventory
                  </button>
                </div>
              </div>

              {/* Detailed Results */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h4 className="font-medium text-gray-900 mb-4">Import Details</h4>
                <div className="space-y-3">
                  {importData.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(item.status)}
                        <div>
                          <div className="font-medium text-gray-900">{item.name}</div>
                          <div className="text-sm text-gray-600">{item.brand}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(item.status)}`}>
                          {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                        </div>
                        {item.status === 'error' && (
                          <div className="text-xs text-red-600 mt-1">Import failed</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        {/* Footer Actions */}
        {currentStep !== 'complete' && (
          <div className="border-t border-gray-200 p-6 bg-gray-50">
            <div className="flex items-center justify-between">
              <button
                onClick={handleClose}
                className="px-6 py-2.5 text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors font-medium"
              >
                Cancel
              </button>
              
              <div className="flex items-center space-x-3">
                {currentStep === 'upload' && (
                  <button
                    onClick={() => handleFileUpload(new File([''], 'sample.csv'))}
                    className="px-6 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors font-medium"
                  >
                    Continue
                  </button>
                )}
                
                {currentStep === 'validate' && (
                  <>
                    <button
                      onClick={() => setCurrentStep('upload')}
                      className="px-6 py-2.5 text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors font-medium"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleValidation}
                      disabled={selectedItems.size === 0}
                      className="px-6 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Import Selected ({selectedItems.size})
                    </button>
                  </>
                )}
                
                {currentStep === 'import' && (
                  <button
                    onClick={handleImport}
                    disabled={isImporting}
                    className="px-6 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                  >
                    {isImporting ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Importing...</span>
                      </>
                    ) : (
                      <>
                        <Package size={16} />
                        <span>Start Import</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
