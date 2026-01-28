import React, { useState, useMemo, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Download, Plus, Info, AlertCircle, Clock, Calendar, Search, X, ChevronDown, Menu, Trash2, FileSpreadsheet } from 'lucide-react';
import { Liquor } from '../types';
import { createPortal } from 'react-dom';

import { DailySalesSummary } from '../components/DailySalesSummary';
import { authenticatedPost, authenticatedGet, authenticatedPatch, fetchDailySalesSummary } from '../utils/api';
import { getAccessToken, isTokenExpired, clearAuthTokens } from '../utils/auth';
import { navigateToLogin } from '../utils/navigation';

interface SalesPageProps {
  inventory: Liquor[];
}

interface StockRecord {
  id: string;
  brandName: string;
  type: string;
  flavour: string;
  date: Date;
  openingStock: { [key: string]: number };
  received: { [key: string]: number };
  withdraw: { [key: string]: number };
  closingStock: { [key: string]: number };
  unitPrice: number;
  payout: number; // New field for payout
  soldBy: string;
  notes?: string;
}

// API response interface
interface SalesApiResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Array<{
    id: number;
    date: string;
    category: string;
    code: string;
    product: string;
    type: {
      id: number;
      name: string;
      slug: string;
      category: string;
    };
    flavor: {
      id: number;
      name: string;
      slug: string;
    };
    opening_stock: { [key: string]: number };
    received_stock: { [key: string]: number };
    withdrawn_stock: { [key: string]: number };
    closing_stock: { [key: string]: number };
    withdrawn_total?: number; // Optional field for payout
    created_at: string;
    last_updated_date: string;
    created_by: string;
    last_updated_by: string;
  }>;
}

// Daily Sales Summary API response interface (needed for state management)
interface DailySalesSummaryResponse {
  date: string;
  summary: {
    opening_balance_count: number;
    opening_balance_amount: number;
    received_count: number;
    received_amount: number;
    sales_amount: number;
    total_profit: number;
  };
  category_breakdown: {
    Liquor: {
      opening_stock_count: number;
      opening_stock_amount: number;
      received_count: number;
      received_amount: number;
      withdrawn_count: number;
      withdrawn_amount: number;
      closing_stock_count: number;
      closing_amount: number;
      sales_value_total: number;
      profit_total: number;
    };
    Beer: {
      opening_stock_count: number;
      opening_stock_amount: number;
      received_count: number;
      received_amount: number;
      withdrawn_count: number;
      withdrawn_amount: number;
      closing_stock_count: number;
      closing_amount: number;
      sales_value_total: number;
      profit_total: number;
    };
    "Country Liquor": {
      opening_stock_count: number;
      opening_stock_amount: number;
      received_count: number;
      received_amount: number;
      withdrawn_count: number;
      withdrawn_amount: number;
      closing_stock_count: number;
      closing_amount: number;
      sales_value_total: number;
      profit_total: number;
    };
  };
  grand_total: {
    opening_stock_count: number;
    opening_stock_amount: number;
    received_count: number;
    received_amount: number;
    withdrawn_count: number;
    withdrawn_amount: number;
    closing_stock_count: number;
    closing_amount: number;
    sales_value_total: number;
    profit_total: number;
  };
}



export function SalesPage({ inventory }: SalesPageProps) {
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get('date');
  
  // Parse date from URL parameter or use current date
  const getInitialDate = () => {
    if (dateParam) {
      const parsedDate = new Date(dateParam);
      return isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    }
    return new Date();
  };
  
  const [selectedDate, setSelectedDate] = useState(getInitialDate());
  const [searchTerm, setSearchTerm] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState(false);
  
  // Loading states for API calls
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Daily Sales Summary state
  const [dailySalesSummary, setDailySalesSummary] = useState<DailySalesSummaryResponse | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  
  // Selection state for row deletion
  const [selectedRows, setSelectedRows] = useState<{[key: string]: Set<string>}>({
    liquor: new Set(),
    beer: new Set(),
    countryLiquor: new Set()
  });

  // Search dropdown state for brand name selection
  const [brandSearchState, setBrandSearchState] = useState<{[key: string]: {
    isOpen: boolean;
    searchTerm: string;
  }}>({});
  
  // Liquor stock records (7 subfields)
  const [liquorStockRecords, setLiquorStockRecords] = useState<StockRecord[]>([]);

  // Beer stock records (3 subfields: 650ml, 550ml, 350ml)
  const [beerStockRecords, setBeerStockRecords] = useState<StockRecord[]>([]);

  // Country Liquor stock records (3 subfields: F, N, 90)
  const [countryLiquorStockRecords, setCountryLiquorStockRecords] = useState<StockRecord[]>([]);

  const liquorSubfields = ["2L", "L", "F", "H", "N", "90", "60"];
  const beerSubfields = ["650", "550", "350"]; // Updated to match API response
  const countryLiquorSubfields = ["F", "N", "90"];

  // API function to fetch daily sales summary
  const fetchDailySalesSummaryData = async (date: Date) => {
    const formattedDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    
    const response = await fetchDailySalesSummary(formattedDate);

    if (!response.ok) {
      let errorMessage = `HTTP error! status: ${response.status}`;
      try {
        const errorData = await response.clone().json();
        errorMessage = errorData.detail || errorData.message || errorMessage;
      } catch {
        // Body already read or not JSON, use default message
      }

      throw new Error(errorMessage);
    }

    const data: DailySalesSummaryResponse = await response.json();
    return data;
  };

  // API function to fetch sales data
  const fetchSalesData = async (date: Date, category: string) => {
    const formattedDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; // YYYY-MM-DD format
    
    const response = await authenticatedGet(`/sales/daily-sales/?date=${formattedDate}&category=${category}`);

    if (!response.ok) {
      // Try to read error details, but handle the case where body is already read
      let errorMessage = `HTTP error! status: ${response.status}`;
      try {
        const errorData = await response.clone().json();
        errorMessage = errorData.detail || errorData.message || errorMessage;
      } catch {
        // Body already read or not JSON, use default message
      }
      throw new Error(errorMessage);
    }

    // Clone the response before reading to avoid body stream issues
    const responseClone = response.clone();
    const data: SalesApiResponse = await responseClone.json();
    
    // Transform API response to match our StockRecord interface
    const transformedRecords: StockRecord[] = data.results.map(record => ({
      id: record.id.toString(),
      brandName: record.product,
      type: record.type.name, // Use the type name from the API
      flavour: record.flavor.name, // Use the flavor name from the API
      date: new Date(record.date),
      openingStock: record.opening_stock,
      received: record.received_stock,
      withdraw: record.withdrawn_stock,
      closingStock: record.closing_stock,
      unitPrice: 0, // Default value since API doesn't provide this
      payout: record.withdrawn_total || 0, // Map withdrawn_total to payout
      soldBy: record.created_by,
      notes: `Code: ${record.code}`
    }));
    
    return transformedRecords;
  };

  // Load data for all categories when date changes
  const loadSalesData = useCallback(async (date: Date) => {
    try {
      setIsLoading(true);
      setError(null);
      setIsLoadingSummary(true);

      
      // Fetch data for all categories and daily sales summary in parallel
      const results = await Promise.allSettled([
        fetchSalesData(date, 'Liquor'),
        fetchSalesData(date, 'Beer'),
        fetchSalesData(date, 'Country Liquor'),
        fetchDailySalesSummaryData(date)
      ]);
      

      
      const liquorData = results[0].status === 'fulfilled' ? results[0].value : [];
      const beerData = results[1].status === 'fulfilled' ? results[1].value : [];
      const countryLiquorData = results[2].status === 'fulfilled' ? results[2].value : [];
      const summaryData = results[3].status === 'fulfilled' ? results[3].value : null;
      

      
      setLiquorStockRecords(liquorData);
      setBeerStockRecords(beerData);
      setCountryLiquorStockRecords(countryLiquorData);
      setDailySalesSummary(summaryData);
      
          } catch {
        setError('Failed to load sales data. Please try again.');
      } finally {
      setIsLoading(false);
      setIsLoadingSummary(false);
    }
  }, []);





  // Filter records by selected date only
  const getRecordsForSelectedDate = (records: StockRecord[]) => {
    // Since the API already returns data for the specific date, we don't need to filter by date again
    // Just apply search filter to all records
    return records.filter(record => 
      record.brandName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.flavour.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  const filteredLiquorRecords = useMemo(() => getRecordsForSelectedDate(liquorStockRecords), [liquorStockRecords, searchTerm]);
  const filteredBeerRecords = useMemo(() => getRecordsForSelectedDate(beerStockRecords), [beerStockRecords, searchTerm]);
  const filteredCountryLiquorRecords = useMemo(() => getRecordsForSelectedDate(countryLiquorStockRecords), [countryLiquorStockRecords, searchTerm]);

  // Check if we have any data for the selected date
  const hasDataForDate = liquorStockRecords.length > 0 || 
                        beerStockRecords.length > 0 || 
                        countryLiquorStockRecords.length > 0;



  // Calculate totals for each category
  const calculateTotals = (records: StockRecord[]) => {
    const totals = { 
      totalValue: 0, 
      totalReceived: 0, 
      totalWithdraw: 0,
      totalClosingStock: 0,
      totalOpeningStock: 0,
      totalReceivedValue: 0,
      totalWithdrawValue: 0,
      totalProfit: 0,
      records: records.length 
    };
    
    records.forEach(record => {
      const openingQty = Object.values(record.openingStock).reduce((sum, qty) => sum + qty, 0);
      const receivedQty = Object.values(record.received).reduce((sum, qty) => sum + qty, 0);
      const withdrawQty = Object.values(record.withdraw).reduce((sum, qty) => sum + qty, 0);
      const closingQty = Object.values(record.closingStock).reduce((sum, qty) => sum + qty, 0);
      
      totals.totalOpeningStock += openingQty;
      totals.totalValue += closingQty * record.payout; // Use payout instead of unitPrice
      totals.totalReceived += receivedQty;
      totals.totalWithdraw += withdrawQty;
      totals.totalClosingStock += closingQty;
      totals.totalReceivedValue += receivedQty * record.payout; // Use payout instead of unitPrice
      totals.totalWithdrawValue += withdrawQty * record.payout; // Use payout instead of unitPrice
      totals.totalProfit += withdrawQty * record.payout * 0.3; // Use payout instead of unitPrice, assuming 30% profit margin
    });
    
    return totals;
  };

  // Update totals calculation to use raw records
  const liquorTotals = useMemo(() => calculateTotals(liquorStockRecords), [liquorStockRecords]);
  const beerTotals = useMemo(() => calculateTotals(beerStockRecords), [beerStockRecords]);
  const countryLiquorTotals = useMemo(() => calculateTotals(countryLiquorStockRecords), [countryLiquorStockRecords]);

  // Remove the old filtered records
  // const filteredLiquorRecords = getFilteredRecords(liquorStockRecords);
  // const filteredBeerRecords = getFilteredRecords(beerStockRecords);
  // const filteredCountryLiquorRecords = getFilteredRecords(countryLiquorStockRecords);

  // Combined totals for dashboard stats
  const combinedTotals = useMemo(() => ({
    totalValue: liquorTotals.totalValue + beerTotals.totalValue + countryLiquorTotals.totalValue,
    totalReceived: liquorTotals.totalReceived + beerTotals.totalReceived + countryLiquorTotals.totalReceived,
    totalWithdraw: liquorTotals.totalWithdraw + beerTotals.totalWithdraw + countryLiquorTotals.totalWithdraw,
    totalClosingStock: liquorTotals.totalClosingStock + beerTotals.totalClosingStock + countryLiquorTotals.totalClosingStock,
    totalOpeningStock: liquorTotals.totalOpeningStock + beerTotals.totalOpeningStock + countryLiquorTotals.totalOpeningStock,
    totalReceivedValue: liquorTotals.totalReceivedValue + beerTotals.totalReceivedValue + countryLiquorTotals.totalReceivedValue,
    totalWithdrawValue: liquorTotals.totalWithdrawValue + beerTotals.totalWithdrawValue + countryLiquorTotals.totalWithdrawValue,
    totalProfit: liquorTotals.totalProfit + beerTotals.totalProfit + countryLiquorTotals.totalProfit,
    records: liquorTotals.records + beerTotals.records + countryLiquorTotals.records
  }), [liquorTotals, beerTotals, countryLiquorTotals]);

  const addNewStockRecord = (category: 'liquor' | 'beer' | 'countryLiquor') => {
    let subfields: string[];
    let setter: React.Dispatch<React.SetStateAction<StockRecord[]>>;

    switch (category) {
      case 'liquor':
        subfields = liquorSubfields;
        setter = setLiquorStockRecords;
        break;
      case 'beer':
        subfields = beerSubfields;
        setter = setBeerStockRecords;
        break;
      case 'countryLiquor':
        subfields = countryLiquorSubfields;
        setter = setCountryLiquorStockRecords;
        break;
    }

    const initialStock = subfields.reduce((acc, field) => ({ ...acc, [field]: 0 }), {});
    
    const newRecord: StockRecord = {
      id: `${category}-${Date.now()}`,
      brandName: '',
      type: '',
      flavour: '',
      date: selectedDate,
      openingStock: initialStock,
      received: initialStock,
      withdraw: initialStock,
      closingStock: initialStock,
      unitPrice: 0,
      payout: 0, // Default value for payout
      soldBy: '',
      notes: ''
    };
    
    // Mark as adding
    setAddingRecords(prev => new Set(prev).add(newRecord.id));
    
    setter(prev => {
      const updated = [...prev, newRecord];
      
      // Auto-scroll to the new record after a brief delay
      setTimeout(() => {
        const newRowElement = document.querySelector(`[data-record-id="${newRecord.id}"]`);
        if (newRowElement) {
          newRowElement.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
        }
      }, 100);
      
      return updated;
    });
  };

  const updateStockRecord = (category: 'liquor' | 'beer' | 'countryLiquor', id: string, field: string, subfield: string | null, value: number) => {
    let setter: React.Dispatch<React.SetStateAction<StockRecord[]>>;

    switch (category) {
      case 'liquor':
        setter = setLiquorStockRecords;
        break;
      case 'beer':
        setter = setBeerStockRecords;
        break;
      case 'countryLiquor':
        setter = setCountryLiquorStockRecords;
        break;
    }

    setter(prev => prev.map(record => {
      if (record.id === id) {
        if (subfield) {
          // Handle nested object fields (openingStock, received, withdraw, closingStock)
          const fieldValue = record[field as keyof Pick<StockRecord, 'openingStock' | 'received' | 'withdraw' | 'closingStock'>] as { [key: string]: number };
          return { 
            ...record, 
            [field]: { ...fieldValue, [subfield]: value }
          };
        } else {
          return { ...record, [field]: value };
        }
      }
      return record;
    }));

    // Trigger silent update for received and withdrawn fields
    if (subfield && (field === 'received' || field === 'withdraw')) {
      debouncedUpdateRecord(category, id, field, subfield, value);
    }
  };

  // Debounced function for silent Daily Sales Summary refresh
  const debouncedRefreshSummary = useCallback(() => {
    // Clear existing timeout
    if (summaryRefreshTimeout.current) {
      clearTimeout(summaryRefreshTimeout.current);
    }

    // Set new timeout for debounced summary refresh
    summaryRefreshTimeout.current = setTimeout(async () => {
      try {

        const summaryData = await fetchDailySalesSummaryData(selectedDate);
        setDailySalesSummary(summaryData);

      } catch (error) {

        // Don't show error to user for silent refresh
      }
    }, 1000); // 1 second delay
  }, [selectedDate]);

  // Debounced update function for silent API calls
  const debouncedUpdateRecord = useCallback((category: 'liquor' | 'beer' | 'countryLiquor', id: string, field: string, subfield: string, value: number) => {
    // Skip update for temporary records (those that start with category name)
    if (id.startsWith(category)) {
      return;
    }

    const updateKey = `${id}-${field}-${subfield}`;
    
    // Clear existing timeout
    if (updateTimeouts.current[updateKey]) {
      clearTimeout(updateTimeouts.current[updateKey]);
    }

    // Set new timeout for debounced update
    updateTimeouts.current[updateKey] = setTimeout(async () => {
      try {
        // Mark record as updating
        setUpdatingRecords(prev => new Set(prev).add(id));
        setUpdateErrors(prev => {
          const newErrors = { ...prev };
          delete newErrors[id];
          return newErrors;
        });
        setUpdateSuccess(prev => {
          const newSuccess = { ...prev };
          delete newSuccess[id];
          return newSuccess;
        });

        // Get the current record data
        let currentRecord: StockRecord | undefined;
        switch (category) {
          case 'liquor':
            currentRecord = liquorStockRecords.find(r => r.id === id);
            break;
          case 'beer':
            currentRecord = beerStockRecords.find(r => r.id === id);
            break;
          case 'countryLiquor':
            currentRecord = countryLiquorStockRecords.find(r => r.id === id);
            break;
        }

        if (!currentRecord) {
          throw new Error('Record not found');
        }

        // Map category to API category format
        const categoryMap = {
          'liquor': 'Liquor',
          'beer': 'Beer',
          'countryLiquor': 'Country Liquor'
        };
        
        const apiCategory = categoryMap[category];
        
        // Format date for API
        const formattedDate = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
        
        // Prepare request body with only the specific field being updated
        const requestBody = {
          date: formattedDate,
          category: apiCategory,
          code: currentRecord.notes?.replace('Code: ', '') || '',
          product: currentRecord.brandName,
          ...(field === 'received' && { received_stock: { [subfield]: value } }),
          ...(field === 'withdraw' && { withdrawn_stock: { [subfield]: value } })
        };

        // Make PATCH request
        const response = await authenticatedPatch(`/sales/daily-sales/${id}/`, requestBody);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.detail || errorData.message || JSON.stringify(errorData) || 'Unknown error'}`);
        }

        // Parse the response data
        const responseData = await response.json();
        
        // Update local state with the response data
        const updatedRecord: StockRecord = {
          id: responseData.id.toString(),
          brandName: responseData.product,
          type: responseData.type?.name || currentRecord.type,
          flavour: responseData.flavor?.name || currentRecord.flavour,
          date: new Date(responseData.date),
          openingStock: responseData.opening_stock,
          received: responseData.received_stock,
          withdraw: responseData.withdrawn_stock,
          closingStock: responseData.closing_stock,
          unitPrice: 0, // Default value since API doesn't provide this
          payout: responseData.withdrawn_total || 0,
          soldBy: responseData.created_by || currentRecord.soldBy,
          notes: `Code: ${responseData.code}`
        };

        // Update the specific record in the appropriate state
        switch (category) {
          case 'liquor':
            setLiquorStockRecords(prev => 
              prev.map(record => {
                const match = record.id === id || record.id === responseData.id.toString();
                return match ? updatedRecord : record;
              })
            );
            break;
          case 'beer':
            setBeerStockRecords(prev => 
              prev.map(record => {
                const match = record.id === id || record.id === responseData.id.toString();
                return match ? updatedRecord : record;
              })
            );
            break;
          case 'countryLiquor':
            setCountryLiquorStockRecords(prev => 
              prev.map(record => {
                const match = record.id === id || record.id === responseData.id.toString();
                return match ? updatedRecord : record;
              })
            );
            break;
        }

        // Mark as successful
        setUpdateSuccess(prev => ({
          ...prev,
          [id]: true
        }));

        // Clear success indicator after 3 seconds
        setTimeout(() => {
          setUpdateSuccess(prev => {
            const newSuccess = { ...prev };
            delete newSuccess[id];
            return newSuccess;
          });
        }, 3000);

        // Trigger silent refresh of daily sales summary
        debouncedRefreshSummary();

      } catch (error) {
        setUpdateErrors(prev => ({
          ...prev,
          [id]: error instanceof Error ? error.message : 'Unknown error'
        }));
      } finally {
        // Remove from updating state
        setUpdatingRecords(prev => {
          const newSet = new Set(prev);
          newSet.delete(id);
          return newSet;
        });
        
        // Clean up timeout reference
        delete updateTimeouts.current[updateKey];
      }
    }, 1000); // 1 second debounce delay
  }, [selectedDate, liquorStockRecords, beerStockRecords, countryLiquorStockRecords]);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const quickDateSelect = (days: number) => {
    const today = new Date();
    const newDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
    setSelectedDate(newDate);
    // Explicitly call the API to ensure data is loaded
    loadSalesData(newDate);
  };

  // Selection and deletion functions
  const toggleRowSelection = (category: 'liquor' | 'beer' | 'countryLiquor', recordId: string) => {
    setSelectedRows(prev => {
      const newSelected = { ...prev };
      const categorySet = new Set(prev[category]);
      
      if (categorySet.has(recordId)) {
        categorySet.delete(recordId);
      } else {
        categorySet.add(recordId);
      }
      
      newSelected[category] = categorySet;
      return newSelected;
    });
  };



  // API function to delete sales records
  const deleteSalesRecords = async (ids: string[]) => {
    try {
      // Use the proper auth utilities that work with the add function
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available. Please log in again.');
      }

      // Check if token is expired using the auth utility
      if (isTokenExpired()) {
        clearAuthTokens();
        navigateToLogin();
        throw new Error('Authentication expired. Please log in again.');
      }

      const response = await fetch('http://127.0.0.1:8000/api/sales/delete-sales/bulk/', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ ids: ids.map(id => parseInt(id)) }),
      });
      
      // Handle 401 errors using the auth utility
      if (response.status === 401) {
        clearAuthTokens();
        navigateToLogin();
        throw new Error('Authentication expired. Please log in again.');
      }
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.detail || errorData.message || JSON.stringify(errorData) || 'Unknown error'}`);
      }

      return await response.json();
    } catch (error) {
      throw error;
    }
  };

  const deleteSelectedRows = async (category: 'liquor' | 'beer' | 'countryLiquor') => {
    const selectedIds = selectedRows[category];
    if (selectedIds.size === 0) return;

    try {
      // Convert Set to Array and filter out temporary IDs (those that start with category name)
      const realIds = Array.from(selectedIds).filter(id => !id.startsWith(category));
      
      // Mark selected records as deleting
      setUpdatingRecords(prev => {
        const newSet = new Set(prev);
        selectedIds.forEach(id => newSet.add(id));
        return newSet;
      });

      // Only call API if there are real IDs to delete
      if (realIds.length > 0) {
        await deleteSalesRecords(realIds);
      }

      let setter: React.Dispatch<React.SetStateAction<StockRecord[]>>;
      
      switch (category) {
        case 'liquor':
          setter = setLiquorStockRecords;
          break;
        case 'beer':
          setter = setBeerStockRecords;
          break;
        case 'countryLiquor':
          setter = setCountryLiquorStockRecords;
          break;
      }

      // Remove records from local state
      setter(prev => prev.filter(record => !selectedIds.has(record.id)));
      
      // Clear selection after deletion
      setSelectedRows(prev => ({
        ...prev,
        [category]: new Set()
      }));

      // Clear deleting state
      setUpdatingRecords(prev => {
        const newSet = new Set(prev);
        selectedIds.forEach(id => newSet.delete(id));
        return newSet;
      });

      // Trigger silent refresh of daily sales summary
      debouncedRefreshSummary();
      
    } catch (error) {
      // Show error notification
      setError(`Failed to delete records: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      // Clear deleting state on error
      setUpdatingRecords(prev => {
        const newSet = new Set(prev);
        selectedIds.forEach(id => newSet.delete(id));
        return newSet;
      });
    }
  };

  const getSelectedCount = (category: 'liquor' | 'beer' | 'countryLiquor') => {
    return selectedRows[category].size;
  };

  // Enhanced search functions
  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setShowSearchDropdown(false);
  };

  const handleSearchClear = () => {
    setSearchTerm('');
    setShowSearchDropdown(false);
  };

  const handleSearchSubmit = (term: string) => {
    setSearchTerm(term);
    setShowSearchDropdown(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      setShowSearchDropdown(false);
    }
  };



  // API function to export PDF
  const exportSalesPDF = async (date: Date) => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available. Please log in again.');
      }

      // Check if token is expired using the auth utility
      if (isTokenExpired()) {
        clearAuthTokens();
        navigateToLogin();
        throw new Error('Authentication expired. Please log in again.');
      }

      // Format date for API (YYYY-MM-DD)
      const formattedDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      
      const response = await fetch(`http://127.0.0.1:8000/api/sales/export-pdf/?date=${formattedDate}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });
      
      // Handle 401 errors using the auth utility
      if (response.status === 401) {
        clearAuthTokens();
        navigateToLogin();
        throw new Error('Authentication expired. Please log in again.');
      }
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.detail || errorData.message || JSON.stringify(errorData) || 'Unknown error'}`);
      }

      // Get the blob from the response
      const blob = await response.blob();
      
      // Create download link
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sales-report-${formattedDate}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      return blob;
    } catch (error) {
      throw error;
    }
  };

  // API function to export Excel
  const exportSalesExcel = async (date: Date) => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available. Please log in again.');
      }

      // Check if token is expired using the auth utility
      if (isTokenExpired()) {
        clearAuthTokens();
        navigateToLogin();
        throw new Error('Authentication expired. Please log in again.');
      }

      // Format date for API (YYYY-MM-DD)
      const formattedDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      
      const response = await fetch(`http://127.0.0.1:8000/api/sales/export-excel/?date=${formattedDate}&fields=detailed`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });
      
      // Handle 401 errors using the auth utility
      if (response.status === 401) {
        clearAuthTokens();
        navigateToLogin();
        throw new Error('Authentication expired. Please log in again.');
      }
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.detail || errorData.message || JSON.stringify(errorData) || 'Unknown error'}`);
      }

      // Get the blob from the response
      const blob = await response.blob();
      
      // Create download link
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sales-report-${formattedDate}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      return blob;
    } catch (error) {
      throw error;
    }
  };

  // Export handlers
  const handleExportStart = () => {
    setIsExporting(true);
    setExportError(null);
  };

  const handleExportComplete = () => {
    setIsExporting(false);
    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  };

  const handleExportError = (error: string) => {
    setIsExporting(false);
    setExportError(error);
  };

  // New export handler that calls the API
  const handleExportClick = async () => {
    try {
      handleExportStart();
      await exportSalesPDF(selectedDate);
      handleExportComplete();
    } catch (error) {
      handleExportError(error instanceof Error ? error.message : 'Export failed');
    }
  };

  // Excel export handler
  const handleExcelExportClick = async () => {
    try {
      handleExportStart();
      await exportSalesExcel(selectedDate);
      handleExportComplete();
    } catch (error) {
      handleExportError(error instanceof Error ? error.message : 'Excel export failed');
    }
  };

  // Tooltip state
  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    content: { brandName: string; type?: string; flavour?: string };
    position: { x: number; y: number };
  }>({
    visible: false,
    content: { brandName: '', type: '', flavour: '' },
    position: { x: 0, y: 0 }
  });

  // Brand search dropdown functions
  const toggleBrandSearch = (recordId: string) => {
    setBrandSearchState(prev => ({
      ...prev,
      [recordId]: {
        isOpen: !prev[recordId]?.isOpen,
        searchTerm: prev[recordId]?.searchTerm || ''
      }
    }));
  };

  // Debounced search function
  const debouncedSearch = useMemo(() => {
    const timeouts: { [key: string]: ReturnType<typeof setTimeout> } = {};
    return (category: string, searchTerm: string) => {
      // Clear existing timeout
      if (timeouts[category]) {
        clearTimeout(timeouts[category]);
      }
      
      // Set new timeout
      timeouts[category] = setTimeout(() => {
        fetchInventorySearch(category, searchTerm);
      }, 300); // 300ms delay
    };
  }, []);

  const updateBrandSearchTerm = (recordId: string, term: string, category: 'liquor' | 'beer' | 'countryLiquor') => {
    setBrandSearchState(prev => ({
      ...prev,
      [recordId]: {
        ...prev[recordId],
        searchTerm: term,
        isOpen: true
      }
    }));
    
    // Trigger debounced search
    debouncedSearch(category, term);
  };

  const closeBrandSearch = (recordId: string) => {
    setBrandSearchState(prev => ({
      ...prev,
      [recordId]: {
        ...prev[recordId],
        isOpen: false
      }
    }));
  };

  // Tooltip functions
  const showTooltip = (event: React.MouseEvent, record: StockRecord) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({
      visible: true,
      content: {
        brandName: record.brandName,
        type: record.type,
        flavour: record.flavour
      },
      position: {
        x: rect.left + rect.width / 2,
        y: rect.top - 10
      }
    });
  };

  const hideTooltip = () => {
    setTooltip(prev => ({ ...prev, visible: false }));
  };

  // API function to add new daily sales record
  const addDailySalesRecord = async (inventoryItem: Liquor, category: 'liquor' | 'beer' | 'countryLiquor', temporaryRecordId?: string) => {
    try {
      // Map category to API category format
      const categoryMap = {
        'liquor': 'Liquor',
        'beer': 'Beer',
        'countryLiquor': 'Country Liquor'
      };
      
      const apiCategory = categoryMap[category];
      
      // Get subfields based on category
      let subfields: string[];
      switch (category) {
        case 'liquor':
          subfields = liquorSubfields;
          break;
        case 'beer':
          subfields = beerSubfields;
          break;
        case 'countryLiquor':
          subfields = countryLiquorSubfields;
          break;
      }
      
      // Create initial stock objects with 0 values
      const initialReceivedStock = subfields.reduce((acc, field) => ({ ...acc, [field]: 0 }), {});
      const initialWithdrawnStock = subfields.reduce((acc, field) => ({ ...acc, [field]: 0 }), {});
      
      // Format date for API
      const formattedDate = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
      
      // Prepare request body - only include required fields
      const requestBody = {
        date: formattedDate,
        category: apiCategory,
        code: inventoryItem.id, // Use the code from search API response
        product: inventoryItem.name,
        received_stock: initialReceivedStock,
        withdrawn_stock: initialWithdrawnStock
      };
      
      const response = await authenticatedPost('/sales/daily-sales/', requestBody);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.detail || errorData.message || JSON.stringify(errorData) || 'Unknown error'}`);
      }

      const data = await response.json();
      
      // Create the new record from API response data
      const newRecord: StockRecord = {
        id: data.id.toString(),
        brandName: data.product,
        type: data.type?.name || inventoryItem.type,
        flavour: data.flavor?.name || inventoryItem.flavour,
        date: new Date(data.date),
        openingStock: data.opening_stock || initialReceivedStock,
        received: data.received_stock || initialReceivedStock,
        withdraw: data.withdrawn_stock || initialWithdrawnStock,
        closingStock: data.closing_stock || initialReceivedStock,
        unitPrice: 0, // Default value since API doesn't provide this
        payout: data.withdrawn_total || 0,
        soldBy: data.created_by || '',
        notes: `Code: ${data.code}`
      };
      
      // Update local state directly instead of reloading all data
      let setter: React.Dispatch<React.SetStateAction<StockRecord[]>>;
      switch (category) {
        case 'liquor':
          setter = setLiquorStockRecords;
          break;
        case 'beer':
          setter = setBeerStockRecords;
          break;
        case 'countryLiquor':
          setter = setCountryLiquorStockRecords;
          break;
      }
      
      if (temporaryRecordId) {
        // Replace the specific temporary record with the real record from API
        // Use a more targeted update to prevent unnecessary re-renders
        setter(prev => {
          const tempIndex = prev.findIndex(record => record.id === temporaryRecordId);
          if (tempIndex !== -1) {
            const newArray = [...prev];
            newArray[tempIndex] = newRecord;
            return newArray;
          }
          return prev;
        });
      } else {
        // Add the new record to the local state (fallback)
        setter(prev => [...prev, newRecord]);
      }
      
      // Trigger silent refresh of daily sales summary
      debouncedRefreshSummary();
      
      return data;
    } catch (error) {
      throw error;
    }
  };

  const selectInventoryItem = async (category: 'liquor' | 'beer' | 'countryLiquor', recordId: string, inventoryItem: Liquor) => {
    try {
      // Mark record as being added
      setAddingRecords(prev => new Set(prev).add(recordId));
      
      // Submit the new record to API and get the created record
      await addDailySalesRecord(inventoryItem, category, recordId);
      
      // Close the dropdown and clear search term
      setBrandSearchState(prev => ({
        ...prev,
        [recordId]: {
          isOpen: false,
          searchTerm: ''
        }
      }));

      // Trigger silent refresh of daily sales summary
      debouncedRefreshSummary();
      
    } catch (error) {
      // Show error notification
      setError(`Failed to add record: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      // Remove the temporary record if API call failed
      let setter: React.Dispatch<React.SetStateAction<StockRecord[]>>;
      switch (category) {
        case 'liquor':
          setter = setLiquorStockRecords;
          break;
        case 'beer':
          setter = setBeerStockRecords;
          break;
        case 'countryLiquor':
          setter = setCountryLiquorStockRecords;
          break;
      }
      
      setter(prev => prev.filter(record => record.id !== recordId));
    } finally {
      // Clear adding state
      setAddingRecords(prev => {
        const newSet = new Set(prev);
        newSet.delete(recordId);
        return newSet;
      });
    }
  };

  // State for inventory search results
  const [inventorySearchResults, setInventorySearchResults] = useState<{[key: string]: Liquor[]}>({});
  const [isSearchingInventory, setIsSearchingInventory] = useState<{[key: string]: boolean}>({});

  // State for silent updates
  const [updatingRecords, setUpdatingRecords] = useState<Set<string>>(new Set());
  const [updateErrors, setUpdateErrors] = useState<{[key: string]: string}>({});
  const [updateSuccess, setUpdateSuccess] = useState<{[key: string]: boolean}>({});
  const [addingRecords, setAddingRecords] = useState<Set<string>>(new Set());
  const updateTimeouts = useRef<{[key: string]: ReturnType<typeof setTimeout>}>({});
  const summaryRefreshTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Function to fetch inventory search results
  const fetchInventorySearch = async (category: string, searchTerm: string) => {
    if (!searchTerm.trim()) {
      setInventorySearchResults(prev => ({ ...prev, [category]: [] }));
      return;
    }

    try {
      setIsSearchingInventory(prev => ({ ...prev, [category]: true }));
      
      const categoryMap = {
        'liquor': 'Liquor',
        'beer': 'Beer', 
        'countryLiquor': 'Country Liquor'
      };
      
      const apiCategory = categoryMap[category as keyof typeof categoryMap];
      
      const response = await authenticatedGet(`/inventory/fast-search/${encodeURIComponent(apiCategory)}/?q=${encodeURIComponent(searchTerm)}`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      // Transform API response to match Liquor interface
      const transformedResults: Liquor[] = data.results?.map((item: any) => {
        // Transform variants to match LiquorVariant interface
        const transformedVariants = item.variants?.map((variant: any) => ({
          size: variant.size,
          price: parseFloat(variant.price) || 0,
          quantity: variant.stock || 0,
          threshold: variant.threshold || 0
        })) || [];
        
        return {
          id: item.code || item.id.toString(), // Use code from API response if available
          name: item.product || item.name || '', // API uses 'product' field
          brand: item.brand || '',
          type: item.type?.name || '', // API has nested type object
          flavour: item.flavor?.name || '', // API has nested flavor object
          category: item.category || '',
          description: item.description || '',
          image: item.image || '',
          variants: transformedVariants,
          tags: item.tags || []
        };
      }) || [];

      setInventorySearchResults(prev => ({ 
        ...prev, 
        [category]: transformedResults.slice(0, 10) // Limit to 10 results
      }));
      
    } catch (error) {
      setInventorySearchResults(prev => ({ ...prev, [category]: [] }));
    } finally {
      setIsSearchingInventory(prev => ({ ...prev, [category]: false }));
    }
  };

  const getFilteredInventory = (searchTerm: string, category: 'liquor' | 'beer' | 'countryLiquor') => {
    if (!searchTerm.trim()) {
      return inventory.slice(0, 10); // Show first 10 items when no search
    }
    
    // Use API search results if available
    const searchResults = inventorySearchResults[category];
    
    if (searchResults && searchResults.length > 0) {
      return searchResults;
    }
    
    // Fallback to local filtering
    const localResults = inventory.filter(item => 
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.flavour.toLowerCase().includes(searchTerm.toLowerCase())
    ).slice(0, 10); // Limit to 10 results
    
    return localResults;
  };

  // Add effect to update date when URL parameter changes
  React.useEffect(() => {
    if (dateParam) {
      const parsedDate = new Date(dateParam);
      if (!isNaN(parsedDate.getTime())) {
        setSelectedDate(parsedDate);
      }
    }
  }, [dateParam]);

  // Cleanup timeouts and clear update states when date changes
  React.useEffect(() => {
    // Clear all pending timeouts
    Object.values(updateTimeouts.current).forEach(timeout => clearTimeout(timeout));
    updateTimeouts.current = {};
    
    // Clear summary refresh timeout
    if (summaryRefreshTimeout.current) {
      clearTimeout(summaryRefreshTimeout.current);
      summaryRefreshTimeout.current = null;
    }
    
    // Clear update states
    setUpdatingRecords(new Set());
    setUpdateErrors({});
    setUpdateSuccess({});
    setAddingRecords(new Set());
  }, [selectedDate.toISOString().split('T')[0]]);



  // Initial data load effect - runs after date is set from URL params
  React.useEffect(() => {
    // Ensure we have a valid date before loading data
    if (selectedDate && !isNaN(selectedDate.getTime())) {
      loadSalesData(selectedDate);
    }
  }, [selectedDate.toISOString().split('T')[0]]); // Use date string to prevent unnecessary re-renders



  // Close brand search dropdowns when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.brand-search-dropdown')) {
        setBrandSearchState(prev => {
          const newState = { ...prev };
          Object.keys(newState).forEach(key => {
            newState[key] = { ...newState[key], isOpen: false };
          });
          return newState;
        });
      }
      
      // Close main search dropdown when clicking outside
      if (!target.closest('.search-container')) {
        setShowSearchDropdown(false);
      }
      
      // Close date picker when clicking outside
      if (!target.closest('.date-picker-container')) {
        setShowDatePicker(false);
      }
      
      // Close export dropdown when clicking outside
      if (!target.closest('.export-dropdown-container')) {
        setShowExportDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);



  // Error state component
  const ErrorState = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
    <div className="text-center py-16">
      <AlertCircle size={64} className="mx-auto text-red-400 mb-4" />
      <h3 className="text-xl font-semibold text-red-600 mb-2">
        Failed to load sales data
      </h3>
      <p className="text-gray-500 mb-6">
        {message}
      </p>
      <div className="flex justify-center gap-3">
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
        >
          Try Again
        </button>
        <button
          onClick={() => setSelectedDate(new Date())}
          className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
        >
          View Today's Data
        </button>
      </div>
    </div>
  );

  // Render premium compact stock table with scroll and sticky header
  const renderCompactStockTable = useCallback((
    title: string,
    records: StockRecord[],
    subfields: string[],
    category: 'liquor' | 'beer' | 'countryLiquor',
    totals: any,
    gradientColors: string,
    className: string = "",
    maxHeight: string = "max-h-[240px]"
  ) => {
    const displayRecords = records; // Show all records
    const hasMoreRecords = false; // Remove artificial limitation

    return (
      <div className={`bg-white shadow-lg rounded-lg overflow-hidden ${className}`}>
        {/* Header */}
        <div className={`px-4 py-3 flex justify-between items-center bg-gradient-to-r ${gradientColors} text-white`}>
          <div className="flex items-center gap-2">
            <Info size={18} className="text-white/80" />
            <h3 className="text-lg font-semibold">{title}</h3>
            <span className="text-sm text-white/70">• {records.length} records</span>
            {getSelectedCount(category) > 0 && (
              <span className="text-sm text-white/90 bg-white/20 px-2 py-1 rounded-full">
                {getSelectedCount(category)} selected
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {getSelectedCount(category) > 0 && (
              <button
                onClick={async () => await deleteSelectedRows(category)}
                disabled={Array.from(selectedRows[category]).some(id => updatingRecords.has(id))}
                className="inline-flex items-center gap-2 bg-red-500/20 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg text-sm font-medium border border-red-300/20 hover:bg-red-500/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {Array.from(selectedRows[category]).some(id => updatingRecords.has(id)) ? (
                  <>
                    <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Delete ({getSelectedCount(category)})</span>
                  </>
                )}
              </button>
            )}
          <button
            onClick={() => addNewStockRecord(category)}
            disabled={addingRecords.size > 0}
            className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg text-sm font-medium border border-white/20 hover:bg-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {addingRecords.size > 0 ? (
              <>
                <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Adding...</span>
              </>
            ) : (
              <>
                <Plus size={14} />
                <span>Add Record</span>
              </>
            )}
          </button>
          </div>
        </div>

        {/* Table Container with Scroll */}
        <div className={`${maxHeight} overflow-y-auto`}>
          <table className="w-full border-collapse">
            <thead className="sticky top-0 z-20">
              <tr>
                <th rowSpan={2} className="py-1 px-1 text-center font-semibold text-gray-900 bg-gray-100 border-b-2 border-r border-gray-300 text-xs w-8 sticky left-0 z-30">
                  {/* Select column header - no select all checkbox */}
                </th>
                <th rowSpan={2} className="py-1 px-1 text-left font-semibold text-gray-900 bg-gray-100 border-b-2 border-r border-gray-300 text-xs w-16 lg:w-24 sticky left-8 z-20">
                  Brand Name
                </th>
                <th colSpan={subfields.length} className="py-0.5 px-0.5 text-center font-semibold text-blue-700 bg-blue-100 border-b border-r border-gray-300 text-xs">
                  Opening Stock
                </th>
                <th colSpan={subfields.length} className="py-0.5 px-0.5 text-center font-semibold text-green-700 bg-green-100 border-b border-r border-gray-300 text-xs">
                  Received
                </th>
                <th colSpan={subfields.length} className="py-0.5 px-0.5 text-center font-semibold text-red-700 bg-red-100 border-b border-r border-gray-300 text-xs">
                  Withdrawn
                </th>
                <th colSpan={subfields.length} className="py-0.5 px-0.5 text-center font-semibold text-purple-700 bg-purple-100 border-b border-r border-gray-300 text-xs">
                  Closing Stock
                </th>
                <th rowSpan={2} className="py-1 px-0.5 text-center font-semibold text-gray-900 bg-gray-100 border-b-2 border-gray-300 text-xs w-12 lg:w-16">
                  Payout (₹)
                </th>
              </tr>
              
              <tr>
                {['openingStock', 'received', 'withdraw', 'closingStock'].map((stockType) => 
                  subfields.map((subfield) => (
                    <th key={`${stockType}-${subfield}`} className={`py-0.5 px-0.5 text-center text-xs font-semibold border-b-2 border-r border-gray-300 uppercase tracking-wider w-6 lg:w-8 ${
                      stockType === 'openingStock' ? 'text-blue-600 bg-blue-50' :
                      stockType === 'received' ? 'text-green-600 bg-green-50' :
                      stockType === 'withdraw' ? 'text-red-600 bg-red-50' :
                      'text-purple-600 bg-purple-50'
                    }`}>
                      {subfield}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            
            <tbody>
              {displayRecords.length === 0 ? (
                <tr>
                  <td colSpan={subfields.length * 4 + 3} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <BarChart3 size={24} className="text-gray-400" />
                      <p className="text-gray-500 text-sm">No {title.toLowerCase()} records for {formatDate(selectedDate)}</p>
                      <button
                        onClick={() => addNewStockRecord(category)}
                        className="text-xs text-purple-600 hover:text-purple-700 font-medium"
                      >
                        Add first record
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                displayRecords.map((record, index) => (
                  <tr key={record.id} data-record-id={record.id} className={`group hover:bg-blue-50/30 transition-all duration-150 border-b border-gray-200/60 ${
                    index % 2 === 0 ? 'bg-white' : 'bg-gray-50/30'
                  } ${selectedRows[category].has(record.id) ? 'bg-blue-50 border-blue-200 shadow-sm' : ''} ${
                    updatingRecords.has(record.id) ? 'opacity-50 bg-yellow-50/30' : ''
                  } ${
                    addingRecords.has(record.id) ? 'opacity-75 bg-green-50/30 border-green-200' : ''
                  }`}>
                    <td className={`py-1 px-1 border-r border-gray-200/80 text-center sticky left-0 z-10 ${
                      selectedRows[category].has(record.id) 
                        ? 'bg-blue-50' 
                        : index % 2 === 0 ? 'bg-white group-hover:bg-blue-50/30' : 'bg-gray-50/30 group-hover:bg-blue-50/30'
                    }`}>
                      <input
                        type="checkbox"
                        checked={selectedRows[category].has(record.id)}
                        onChange={() => toggleRowSelection(category, record.id)}
                        disabled={updatingRecords.has(record.id) || addingRecords.has(record.id)}
                        className="w-3 h-3 text-blue-600 bg-white border-gray-300 rounded shadow-sm focus:ring-blue-500 focus:ring-1 focus:border-blue-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      />
                    </td>
                    <td className={`py-1 px-1 border-r border-gray-200/80 sticky left-6 z-10 ${
                      selectedRows[category].has(record.id) 
                        ? 'bg-blue-50' 
                        : index % 2 === 0 ? 'bg-white group-hover:bg-blue-50/30' : 'bg-gray-50/30 group-hover:bg-blue-50/30'
                    }`}>
                      <div className="w-full space-y-0.5 relative">
                        {/* Conditional rendering based on whether record is blank/new */}
                        {!record.brandName ? (
                          /* New Record - Search Bar */
                          <div className="relative brand-search-dropdown">
                            <input
                              type="text"
                              placeholder="Search..."
                              value={brandSearchState[record.id]?.searchTerm || ''}
                              onChange={(e) => updateBrandSearchTerm(record.id, e.target.value, category)}
                              onFocus={() => toggleBrandSearch(record.id)}
                              className="w-full font-medium text-gray-900 bg-white border border-gray-300/60 hover:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-500/20 focus:border-blue-500 rounded-sm px-1 py-0.5 text-xs shadow-sm transition-all"
                            />
                            
                            {/* Search Results Dropdown */}
                            {(brandSearchState[record.id]?.searchTerm || brandSearchState[record.id]?.isOpen) && createPortal(
                              <div 
                                className="fixed bg-white border border-gray-300 rounded-md shadow-2xl z-[99999] max-h-48 overflow-y-auto"
                                style={{
                                  top: (() => {
                                    const inputElement = document.querySelector(`[data-record-id="${record.id}"] input[type="text"]`) as HTMLElement;
                                    if (inputElement) {
                                      const rect = inputElement.getBoundingClientRect();
                                      return rect.bottom + 4;
                                    }
                                    return 0;
                                  })(),
                                  left: (() => {
                                    const inputElement = document.querySelector(`[data-record-id="${record.id}"] input[type="text"]`) as HTMLElement;
                                    if (inputElement) {
                                      const rect = inputElement.getBoundingClientRect();
                                      return rect.left;
                                    }
                                    return 0;
                                  })(),
                                  width: (() => {
                                    const inputElement = document.querySelector(`[data-record-id="${record.id}"] input[type="text"]`) as HTMLElement;
                                    if (inputElement) {
                                      return inputElement.offsetWidth;
                                    }
                                    return 200;
                                  })()
                                }}
                              >

                                
                                {isSearchingInventory[category] && (
                                  <div className="px-3 py-4 text-xs text-gray-500 text-center">
                                    Searching...
                                  </div>
                                )}
                                
                                {!isSearchingInventory[category] && getFilteredInventory(brandSearchState[record.id]?.searchTerm || '', category).map((item) => (
                                  <div
                                    key={item.id}
                                    onClick={() => selectInventoryItem(category, record.id, item)}
                                    className="px-3 py-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0 transition-colors"
                                  >
                                    <div className="text-xs font-semibold text-gray-900">{item.name}</div>
                                    <div className="text-xs text-gray-600 mt-0.5">
                                      {item.type && item.flavour ? `${item.type} • ${item.flavour}` : 
                                       item.type || item.flavour || 'No type/flavor info'}
                                    </div>
                                  </div>
                                ))}
                                
                                {!isSearchingInventory[category] && getFilteredInventory(brandSearchState[record.id]?.searchTerm || '', category).length === 0 && (
                                  <div className="px-3 py-4 text-xs text-gray-500 text-center">
                                    No matching products found
                                  </div>
                                )}
                              </div>,
                              document.body
                            )}
                          </div>
                                                ) : (
                          /* Existing Record - Read Only with Hover Tooltip */
                          <div 
                            className="w-full font-bold text-black bg-transparent px-1 py-0.5 text-xs cursor-help"
                            onMouseEnter={(e) => showTooltip(e, record)}
                            onMouseLeave={hideTooltip}
                          >
                            {record.brandName}
                          </div>
                        )}
                      </div>
                    </td>
                    
                    {/* Opening Stock */}
                    {subfields.map((subfield) => (
                      <td key={`opening-${subfield}`} className="p-0 border-r border-gray-200/80">
                        <div className="w-full h-full bg-blue-50/40 px-1 py-1 text-center text-xs font-medium text-blue-800 flex items-center justify-center group-hover:bg-blue-50/50 transition-colors">
                          {record.openingStock[subfield] || 0}
                        </div>
                      </td>
                    ))}
                    
                    {/* Received */}
                    {subfields.map((subfield) => (
                      <td key={`received-${subfield}`} className="p-0 border-r border-gray-200/80 relative">
                        <input
                          type="number"
                          min="0"
                          value={record.received[subfield] || 0}
                          onChange={(e) => updateStockRecord(category, record.id, 'received', subfield, parseInt(e.target.value) || 0)}
                          className={`w-full h-full px-1 py-1 text-center text-xs font-medium focus:outline-none focus:ring-1 transition-all border-0 group-hover:bg-green-50/50 ${
                            updatingRecords.has(record.id) 
                              ? 'bg-yellow-50/60 text-yellow-800 focus:bg-yellow-100/60 focus:ring-yellow-500/20' 
                              : updateErrors[record.id]
                              ? 'bg-red-50/60 text-red-800 focus:bg-red-100/60 focus:ring-red-500/20'
                              : updateSuccess[record.id]
                              ? 'bg-green-50/60 text-green-800 focus:bg-green-100/60 focus:ring-green-500/20'
                              : 'bg-green-50/40 text-green-800 focus:bg-green-100/60 focus:ring-green-500/20 hover:bg-green-50/60'
                          }`}
                        />
                        {/* Update indicator */}
                        {updatingRecords.has(record.id) && (
                          <div className="absolute top-0 right-0 w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
                        )}
                        {/* Error indicator */}
                        {updateErrors[record.id] && (
                          <div className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full"></div>
                        )}
                        {/* Success indicator */}
                        {updateSuccess[record.id] && (
                          <div className="absolute top-0 right-0 w-2 h-2 bg-green-500 rounded-full"></div>
                        )}
                      </td>
                    ))}
                    
                    {/* Withdraw */}
                    {subfields.map((subfield) => (
                      <td key={`withdraw-${subfield}`} className="p-0 border-r border-gray-200/80 relative">
                        <input
                          type="number"
                          min="0"
                          value={record.withdraw[subfield] || 0}
                          onChange={(e) => updateStockRecord(category, record.id, 'withdraw', subfield, parseInt(e.target.value) || 0)}
                          className={`w-full h-full px-1 py-1 text-center text-xs font-medium focus:outline-none focus:ring-1 transition-all border-0 group-hover:bg-red-50/50 ${
                            updatingRecords.has(record.id) 
                              ? 'bg-yellow-50/60 text-yellow-800 focus:bg-yellow-100/60 focus:ring-yellow-500/20' 
                              : updateErrors[record.id]
                              ? 'bg-red-50/60 text-red-800 focus:bg-red-100/60 focus:ring-red-500/20'
                              : updateSuccess[record.id]
                              ? 'bg-green-50/60 text-green-800 focus:bg-green-100/60 focus:ring-green-500/20'
                              : 'bg-red-50/40 text-red-800 focus:bg-red-100/60 focus:ring-red-500/20 hover:bg-red-50/60'
                          }`}
                        />
                        {/* Update indicator */}
                        {updatingRecords.has(record.id) && (
                          <div className="absolute top-0 right-0 w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
                        )}
                        {/* Error indicator */}
                        {updateErrors[record.id] && (
                          <div className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full"></div>
                        )}
                        {/* Success indicator */}
                        {updateSuccess[record.id] && (
                          <div className="absolute top-0 right-0 w-2 h-2 bg-green-500 rounded-full"></div>
                        )}
                      </td>
                    ))}
                    
                    {/* Closing Stock */}
                    {subfields.map((subfield) => (
                      <td key={`closing-${subfield}`} className="p-0 border-r border-gray-200/80">
                        <div className="w-full h-full bg-purple-50/40 px-1 py-1 text-center text-xs font-bold text-purple-800 flex items-center justify-center group-hover:bg-purple-50/50 transition-colors">
                          {record.closingStock[subfield] || 0}
                        </div>
                      </td>
                    ))}
                    
                    {/* Payout */}
                    <td className="py-1 px-1 border-r border-gray-200/80">
                      <div className="w-full text-center font-semibold text-gray-800 bg-gray-50/40 px-1 py-0.5 text-xs rounded-sm">
                        ₹{record.payout.toFixed(2)}
                      </div>
                    </td>
                  </tr>
                ))
              )}
              
              {/* Totals Row */}
              {displayRecords.length > 0 && (
                <tr className="font-bold bg-gradient-to-r from-slate-100 to-slate-200 border-t-2 border-slate-300 sticky bottom-0 z-10 shadow-sm">
                  <td className="py-1 px-1 bg-gradient-to-r from-slate-100 to-slate-200 border-r border-slate-300 sticky left-0 z-20">
                    {/* Empty checkbox column for totals row */}
                  </td>
                  <td className="py-1 px-1 bg-gradient-to-r from-slate-100 to-slate-200 border-r border-slate-300 sticky left-6 z-20">
                    <span className="font-bold text-slate-800 text-xs tracking-wide">TOTAL</span>
                  </td>
                  
                  {/* Opening Stock Totals */}
                  {subfields.map((subfield) => (
                    <td key={`total-opening-${subfield}`} className="p-0 border-r border-slate-300">
                      <div className="px-1 py-1 text-center font-bold text-blue-900 bg-blue-100/80 text-xs">
                        {records.reduce((sum, record) => sum + (record.openingStock[subfield] || 0), 0)}
                      </div>
                    </td>
                  ))}
                  
                  {/* Received Totals */}
                  {subfields.map((subfield) => (
                    <td key={`total-received-${subfield}`} className="p-0 border-r border-slate-300">
                      <div className="px-1 py-1 text-center font-bold text-green-900 bg-green-100/80 text-xs">
                        {records.reduce((sum, record) => sum + (record.received[subfield] || 0), 0)}
                      </div>
                    </td>
                  ))}
                  
                  {/* Withdraw Totals */}
                  {subfields.map((subfield) => (
                    <td key={`total-withdraw-${subfield}`} className="p-0 border-r border-slate-300">
                      <div className="px-1 py-1 text-center font-bold text-red-900 bg-red-100/80 text-xs">
                        {records.reduce((sum, record) => sum + (record.withdraw[subfield] || 0), 0)}
                      </div>
                    </td>
                  ))}
                  
                  {/* Closing Stock Totals */}
                  {subfields.map((subfield) => (
                    <td key={`total-closing-${subfield}`} className="p-0 border-r border-slate-300">
                      <div className="px-1 py-1 text-center font-bold text-purple-900 bg-purple-100/80 text-xs">
                        {records.reduce((sum, record) => sum + (record.closingStock[subfield] || 0), 0)}
                      </div>
                    </td>
                  ))}
                  
                  {/* Average Payout */}
                  <td className="py-1 px-1 text-center border-r border-slate-300">
                    <span className="font-bold text-slate-800 text-xs">
                      ₹{records.length > 0 ? (records.reduce((sum, record) => sum + record.payout, 0) / records.length).toFixed(2) : '0.00'}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Show more indicator */}
      </div>
    );
  }, [selectedRows, getSelectedCount, addNewStockRecord, deleteSelectedRows, updateStockRecord, toggleRowSelection, toggleBrandSearch, updateBrandSearchTerm, closeBrandSearch, showTooltip, hideTooltip, formatDate, searchTerm, isLoading, brandSearchState, inventorySearchResults, isSearchingInventory, tooltip, updatingRecords, updateErrors, updateSuccess, addingRecords]);



  // Portal-based tooltip component
  const TooltipPortal = () => {
    if (!tooltip.visible) return null;

    return createPortal(
      <div
        className="fixed z-[99999] pointer-events-none"
        style={{
          left: tooltip.position.x,
          top: tooltip.position.y,
          transform: 'translateX(-50%) translateY(-100%)'
        }}
      >
        <div className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white text-xs rounded-xl shadow-2xl border border-gray-700/50 backdrop-blur-sm px-3 py-2.5 min-w-[200px]">
          {/* Header with brand name */}
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-gray-600/30">
            <div className="w-2 h-2 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full"></div>
            <div className="font-bold text-sm text-white/90">{tooltip.content.brandName}</div>
          </div>
          
          {/* Content grid */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-gray-300 text-xs font-medium">Type</span>
              <span className={`text-xs font-semibold ${tooltip.content.type ? 'text-emerald-300' : 'text-gray-500'}`}>
                {tooltip.content.type || 'Not set'}
              </span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-gray-300 text-xs font-medium">Flavor</span>
              <span className={`text-xs font-semibold ${tooltip.content.flavour ? 'text-blue-300' : 'text-gray-500'}`}>
                {tooltip.content.flavour || 'Not set'}
              </span>
            </div>
          </div>
          
          {/* Decorative bottom accent */}
          <div className="absolute -bottom-px left-1/2 transform -translate-x-1/2 w-8 h-px bg-gradient-to-r from-transparent via-purple-400 to-transparent"></div>
        </div>
        
        {/* Arrow */}
        <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-6 border-r-6 border-t-6 border-transparent border-t-gray-800"></div>
      </div>,
      document.body
    );
  };

  return (
    <div className="relative min-h-screen bg-gray-50 overflow-x-hidden">
      <TooltipPortal />
      
      {/* Export Notifications */}
      {exportError && (
        <div className="fixed top-4 right-4 bg-red-500 text-white px-6 py-4 rounded-lg shadow-lg z-50 animate-in slide-in-from-right duration-300">
          <div className="flex items-center gap-3">
            <AlertCircle size={20} />
            <div>
              <h4 className="font-semibold">Export Failed</h4>
              <p className="text-sm opacity-90">{exportError}</p>
            </div>
            <button
              onClick={() => setExportError(null)}
              className="ml-4 hover:bg-red-600 p-1 rounded transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Update Error Notifications */}
      {Object.keys(updateErrors).length > 0 && (
        <div className="fixed top-20 right-4 bg-orange-500 text-white px-6 py-4 rounded-lg shadow-lg z-50 animate-in slide-in-from-right duration-300">
          <div className="flex items-center gap-3">
            <AlertCircle size={20} />
            <div>
              <h4 className="font-semibold">Update Errors</h4>
              <p className="text-sm opacity-90">
                {Object.keys(updateErrors).length} record(s) failed to update
              </p>
            </div>
            <button
              onClick={() => setUpdateErrors({})}
              className="ml-4 hover:bg-orange-600 p-1 rounded transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Update Success Notifications */}
      {Object.keys(updateSuccess).length > 0 && (
        <div className="fixed top-36 right-4 bg-green-500 text-white px-6 py-4 rounded-lg shadow-lg z-50 animate-in slide-in-from-right duration-300">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 bg-white rounded-full flex items-center justify-center">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            </div>
            <div>
              <h4 className="font-semibold">Update Successful</h4>
              <p className="text-sm opacity-90">
                {Object.keys(updateSuccess).length} record(s) updated successfully
              </p>
            </div>
            <button
              onClick={() => setUpdateSuccess({})}
              className="ml-4 hover:bg-green-600 p-1 rounded transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      
      {exportSuccess && (
        <div className="fixed top-4 right-4 bg-green-500 text-white px-6 py-4 rounded-lg shadow-lg z-50 animate-in slide-in-from-right duration-300">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 bg-white rounded-full flex items-center justify-center">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            </div>
            <div>
              <h4 className="font-semibold">Export Successful</h4>
              <p className="text-sm opacity-90">PDF report has been downloaded</p>
            </div>
            <button
              onClick={() => setExportSuccess(false)}
              className="ml-4 hover:bg-green-600 p-1 rounded transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      <div className="px-4 lg:px-6">
        {/* Aesthetic Header */}
        <div className="bg-white shadow-lg p-6 mb-6" style={{ borderRadius: '12px' }}>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl shadow-sm flex items-center justify-center">
                  <BarChart3 size={24} className="text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Daily Stock Management</h2>
                  {isLoading && (
                    <div className="flex items-center gap-2 mt-1">
                      <Clock size={14} className="text-blue-500 animate-spin" />
                      <span className="text-sm font-medium text-blue-700">Loading...</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {/* Mobile Menu Button */}
            <button
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="lg:hidden flex items-center gap-2 px-4 py-2.5 text-gray-600 hover:text-gray-900 transition-colors rounded-xl border border-gray-200 hover:bg-gray-50"
            >
              <Menu size={18} />
              <span className="font-medium">Options</span>
            </button>
            
            {/* Desktop Actions */}
            <div className="hidden lg:flex items-center gap-3">
              {/* Refresh Button */}
              <button 
                onClick={() => {
                  // Force a fresh API call by clearing any cached data first
                  setLiquorStockRecords([]);
                  setBeerStockRecords([]);
                  setCountryLiquorStockRecords([]);
                  setError(null);
                  loadSalesData(selectedDate);
                }}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2.5 text-gray-600 hover:text-gray-900 transition-colors rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Clock size={18} />
                <span className="font-medium">{isLoading ? 'Loading...' : 'Refresh'}</span>
                {isLoading && (
                  <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
                )}
              </button>            
              
              {/* Unified Export Button with Dropdown */}
              <div className="relative group export-dropdown-container">
                <button
                  onClick={() => setShowExportDropdown(!showExportDropdown)}
                  disabled={!hasDataForDate || isLoading}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-colors ${
                    !hasDataForDate || isLoading
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 shadow-lg shadow-purple-500/25'
                  }`}
                >
                  {isExporting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span className="font-medium">Generating...</span>
                    </>
                  ) : (
                    <>
                      <Download size={18} />
                      <span className="font-medium">Export</span>
                      <ChevronDown size={16} className="transition-transform duration-200 group-hover:scale-110" />
                    </>
                  )}
                </button>
                
                {/* Export Dropdown */}
                {showExportDropdown && !isExporting && hasDataForDate && !isLoading && (
                  <div className="absolute top-full right-0 mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 animate-in fade-in-0 slide-in-from-top-2 duration-200 backdrop-blur-sm min-w-[180px]">
                    <div className="p-2">
                      {/* PDF Export Option */}
                      <button
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExportClick();
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left text-gray-700 hover:bg-purple-50 hover:text-purple-700 rounded-lg transition-all duration-200 group/item"
                      >
                        <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center group-hover/item:scale-110 transition-transform duration-200">
                          <Download size={16} className="text-white" />
                        </div>
                        <div className="flex-1">
                          <div className="font-semibold text-sm">Export as PDF</div>
                          <div className="text-xs text-gray-500">Download sales report as PDF</div>
                        </div>
                      </button>
                      
                      {/* Excel Export Option */}
                      <button
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExcelExportClick();
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left text-gray-700 hover:bg-green-50 hover:text-green-700 rounded-lg transition-all duration-200 group/item"
                      >
                        <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-emerald-500 rounded-lg flex items-center justify-center group-hover/item:scale-110 transition-transform duration-200">
                          <FileSpreadsheet size={16} className="text-white" />
                        </div>
                        <div className="flex-1">
                          <div className="font-semibold text-sm">Export as Excel</div>
                          <div className="text-xs text-gray-500">Download sales report as Excel</div>
                        </div>
                      </button>
                    </div>
                  </div>
                )}
                
                {/* Simple Tooltip for disabled state */}
                {(!hasDataForDate || isLoading) && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50">
                    {isLoading ? 'Loading data...' : 'No data available for export'}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {showMobileFilters && (
        <div className="lg:hidden bg-white shadow-lg p-4 mb-4 mx-4 rounded-xl border border-gray-200">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Quick Actions</h3>
              <button
                onClick={() => setShowMobileFilters(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={16} className="text-gray-500" />
              </button>
            </div>
            
            {/* Mobile Refresh Button */}
            <button 
              onClick={() => {
                // Force a fresh API call by clearing any cached data first
                setLiquorStockRecords([]);
                setBeerStockRecords([]);
                setCountryLiquorStockRecords([]);
                setError(null);
                loadSalesData(selectedDate);
                setShowMobileFilters(false);
              }}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 px-4 py-3 text-gray-600 hover:text-gray-900 transition-colors rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Clock size={18} />
              <span className="font-medium">{isLoading ? 'Loading...' : 'Refresh Data'}</span>
              {isLoading && (
                <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
              )}
            </button>
            
            {/* Mobile Today Button */}
            <button
              onClick={() => {
                quickDateSelect(0);
                setShowMobileFilters(false);
              }}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl hover:from-purple-600 hover:to-pink-600 transition-colors shadow-lg"
            >
              <Calendar size={18} />
              <span className="font-medium">View Today</span>
            </button>
            
            {/* Mobile Export Buttons */}
            <div className="flex flex-col gap-2">
              {/* Mobile PDF Export Button */}
              <button
                onClick={handleExportClick}
                disabled={!hasDataForDate || isLoading}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl transition-colors ${
                  !hasDataForDate || isLoading
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 shadow-lg'
                }`}
              >
                {isExporting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span className="font-medium">Generating...</span>
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    <span className="font-medium">Export PDF</span>
                  </>
                )}
              </button>

              {/* Mobile Excel Export Button */}
              <button
                onClick={handleExcelExportClick}
                disabled={!hasDataForDate || isLoading}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl transition-colors ${
                  !hasDataForDate || isLoading
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-green-500 to-emerald-500 text-white hover:from-green-600 hover:to-emerald-600 shadow-lg'
                }`}
              >
                {isExporting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span className="font-medium">Generating...</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet size={18} />
                    <span className="font-medium">Export Excel</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 lg:px-6">
        {/* Date Selection */}
        <div className="bg-white shadow-lg p-6 mb-6" style={{ borderRadius: '12px' }}>
          <div className="flex flex-col xl:flex-row gap-4 items-start xl:items-center justify-between">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full xl:w-auto">
              <div className="relative date-picker-container">
                <button
                  onClick={() => setShowDatePicker(!showDatePicker)}
                  className="flex items-center gap-3 px-4 py-3 bg-white hover:bg-gray-50 rounded-xl border border-gray-200 transition-all duration-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 min-w-[200px] group"
                >
                  <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg group-hover:scale-110 transition-transform duration-200">
                    <Calendar size={16} className="text-white" />
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-xs text-gray-500 font-medium">Selected Date</span>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">{formatDate(selectedDate)}</span>
                      {selectedDate.toDateString() === new Date().toDateString() && (
                        <div className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded-full">
                          Today
                        </div>
                      )}
                    </div>
                  </div>
                  <ChevronDown 
                    size={16} 
                    className={`text-gray-400 ml-auto transition-transform duration-300 ${
                      showDatePicker ? 'rotate-180' : ''
                    }`} 
                  />
                </button>
                
                                  {/* Enhanced Date Picker */}
                  {showDatePicker && (
                                        <div className="absolute top-full left-0 mt-3 bg-gradient-to-br from-white to-gray-50 rounded-2xl shadow-2xl border border-gray-200 z-50 animate-in fade-in-0 slide-in-from-top-2 duration-200 backdrop-blur-sm">
                      <div className="p-6">
                      {/* Header */}
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-900">Select Date</h3>
                        <button
                          onClick={() => setShowDatePicker(false)}
                          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          <X size={16} className="text-gray-500" />
                        </button>
                      </div>
                      
                      {/* Date Input */}
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Quick Date Selection
                        </label>
                        <div className="relative">
                          <input
                            type="date"
                            value={`${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`}
                            onChange={(e) => {
                              setSelectedDate(new Date(e.target.value));
                              setShowDatePicker(false);
                            }}
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 hover:border-gray-300"
                          />
                          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                            <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Date Range Info */}
                      <div className="mt-4 p-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <Info size={14} className="text-blue-500" />
                          <span className="text-xs font-medium text-blue-700">Date Range</span>
                        </div>
                        <p className="text-xs text-blue-600">
                          You can select any date to view historical sales data. The system will automatically load data for the selected date.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="flex gap-2 flex-wrap">
                {[
                  
                  { label: 'Yesterday', days: -1, icon: Calendar },
                  { label: 'Today', days: 0, icon: Calendar },
                  // { label: 'Tomorrow', days: 1, icon: Calendar }
                ].map(({ label, days, icon: Icon }) => {
                  const today = new Date();
                  const targetDate = new Date(today);
                  targetDate.setDate(today.getDate() + days);
                  const isSelected = selectedDate.toDateString() === targetDate.toDateString();
                  return (
                    <button
                      key={label}
                      onClick={() => quickDateSelect(days)}
                      className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all duration-200 ${
                        isSelected
                          ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/25'
                          : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 hover:border-gray-300 hover:shadow-md'
                      }`}
                    >
                      <Icon size={14} className={isSelected ? 'text-white' : 'text-gray-500'} />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            
            {/* Enhanced Search Bar */}
            <div className="relative w-full xl:w-80 group search-container">
              <div className="relative">
                {/* Search Icon */}
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 flex items-center justify-center z-10">
                  <Search 
                    className={`transition-all duration-300 ${
                      searchTerm ? 'text-purple-500 scale-110 animate-pulse' : 'text-gray-500 group-hover:text-gray-600'
                    }`} 
                    size={18} 
                  />
                </div>
                
                {/* Search Input */}
                <input
                  type="text"
                  placeholder="Search brands, types, flavours..."
                  value={searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => setShowSearchDropdown(true)}
                  onKeyDown={handleKeyDown}
                  className="w-full pl-12 pr-12 py-3 bg-white border border-gray-200 rounded-xl shadow-sm transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 hover:border-gray-300 group-hover:shadow-md focus:shadow-lg placeholder-gray-400 text-gray-700 font-medium focus:scale-[1.02]"
                />
                
                {/* Clear Button */}
                {searchTerm && (
                  <button
                    onClick={handleSearchClear}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-all duration-200 hover:scale-110"
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
                
                {/* Search Results Count Badge */}
                {searchTerm && (
                  <div className="absolute -top-2 -right-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs font-bold px-2 py-1 rounded-full shadow-lg animate-pulse">
                    {isLoading ? (
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-white rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    ) : (
                      `${filteredLiquorRecords.length + filteredBeerRecords.length + filteredCountryLiquorRecords.length} results`
                    )}
                  </div>
                )}
              </div>
              
              {/* Search Suggestions Dropdown */}
              {showSearchDropdown && searchTerm && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-200 z-50 max-h-64 overflow-y-auto animate-in fade-in-0 slide-in-from-top-2 duration-200">
                  <div className="p-3 border-b border-gray-100">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Search size={14} className="text-purple-500" />
                      <span>Search results for "{searchTerm}"</span>
                    </div>
                  </div>
                  
                  {/* Quick Filters */}
                  <div className="p-3 border-b border-gray-100">
                    <div className="flex flex-wrap gap-2">
                      {['Liquor', 'Beer', 'Country Liquor'].map((category) => {
                        const count = category === 'Liquor' ? filteredLiquorRecords.length :
                                     category === 'Beer' ? filteredBeerRecords.length :
                                     filteredCountryLiquorRecords.length;
                        return (
                          <button
                            key={category}
                            onClick={() => handleSearchSubmit(category.toLowerCase())}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                              count > 0 
                                ? 'bg-purple-100 text-purple-700 hover:bg-purple-200' 
                                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            }`}
                            disabled={count === 0}
                          >
                            {category} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Liquor Table - Full Width */}
        {isLoading ? (
          <div className="bg-white rounded-xl shadow-lg p-8 mb-8 text-center py-16">
            <Clock size={48} className="mx-auto text-gray-400 mb-4 animate-spin" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">Loading Sales Data...</h3>
            <p className="text-gray-500 mb-6">Please wait while we fetch the daily sales data.</p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-xl shadow-lg p-8 mb-8">
            <ErrorState message={error} onRetry={() => loadSalesData(selectedDate)} />
          </div>
        ) : (
          <>           
            
            {/* Liquor Table - Full Width */}
            <div className="mb-0">
              {renderCompactStockTable(
                'Liquor',
                filteredLiquorRecords,
                liquorSubfields,
                'liquor',
                liquorTotals,
                'from-purple-500 to-purple-600',
                'rounded-b-none border-b-0',
                'max-h-[560px]'
              )}
            </div>

            {/* Beer and Country Liquor Tables - Side by Side, unified with Liquor */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-0 mb-8">
              {renderCompactStockTable(
                'Beer',
                filteredBeerRecords,
                beerSubfields,
                'beer',
                beerTotals,
                'from-amber-500 to-orange-600',
                'rounded-none border-r-0 xl:border-r border-b-0',
                'max-h-[400px]'
              )}

              {renderCompactStockTable(
                'Country Liquor',
                filteredCountryLiquorRecords,
                countryLiquorSubfields,
                'countryLiquor',
                countryLiquorTotals,
                'from-emerald-500 to-green-600',
                'rounded-none xl:rounded-br-lg rounded-b-lg',
                'max-h-[400px]'
              )}
            </div>
          </>
        )}

        {/* Daily Sales Summary Component */}
        <DailySalesSummary
          dailySalesSummary={dailySalesSummary}
          isLoadingSummary={isLoadingSummary}
          selectedDate={selectedDate}
          formatDate={formatDate}
        />
      </div>
      
      {/* Bottom padding to ensure content doesn't get hidden behind sidebar */}
      <div className="h-24"></div>
    </div>
  );
}