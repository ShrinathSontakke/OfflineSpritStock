import { getAccessToken, clearAuthTokens, isTokenExpired } from './auth';
import { navigateToLogin } from './navigation';

const API_BASE_URL = 'http://127.0.0.1:8000/api';

// Request cache for GET requests
const requestCache = new Map<string, { data: any; timestamp: number; ttl: number }>();

// Request deduplication
const pendingRequests = new Map<string, Promise<Response>>();

/**
 * Makes an authenticated API request with the access token
 * @param endpoint - The API endpoint (without base URL)
 * @param options - Fetch options
 * @returns Promise with the response
 */
export const authenticatedRequest = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  // Check if token is expired before making the request
  if (isTokenExpired()) {
    clearAuthTokens();
    // Don't dispatch event here - let the auth system handle it
    navigateToLogin();
    throw new Error('Authentication expired. Please log in again.');
  }

  const accessToken = getAccessToken();
  
  if (!accessToken) {
    throw new Error('No access token available. Please log in again.');
  }

  const url = `${API_BASE_URL}${endpoint}`;
  

  
  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`,
  };

  const config: RequestInit = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, config);
    
    // If the token is expired (401), clear auth tokens and redirect to login
    if (response.status === 401) {
      clearAuthTokens();
      
      // Don't dispatch event here - just redirect
      navigateToLogin();
      
      throw new Error('Authentication expired. Please log in again.');
    }
    
    return response;
  } catch (error) {
    // If it's already a token expiration error, re-throw it
    if (error instanceof Error && error.message.includes('Authentication expired')) {
      throw error;
    }
    
    // For network errors, check if token is expired
    if (isTokenExpired()) {
      clearAuthTokens();
      // Don't dispatch event here - just redirect
      navigateToLogin();
      throw new Error('Authentication expired. Please log in again.');
    }
    
    throw error;
  }
};

/**
 * Makes a GET request to an authenticated endpoint with caching
 * @param endpoint - The API endpoint
 * @param useCache - Whether to use cache (default: true)
 * @param cacheTTL - Cache TTL in milliseconds (default: 5 minutes)
 * @returns Promise with the response
 */
export const authenticatedGet = async (
  endpoint: string, 
  useCache: boolean = true,
  cacheTTL: number = 5 * 60 * 1000
): Promise<Response> => {
  const cacheKey = `GET:${endpoint}`;
  
  // Check cache for GET requests
  if (useCache) {
    const cached = requestCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp) < cached.ttl) {
      // Return cached response
      return new Response(JSON.stringify(cached.data), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  // Check for pending requests to avoid duplicates
  if (pendingRequests.has(cacheKey)) {
    return pendingRequests.get(cacheKey)!;
  }

  // Create new request
  const requestPromise = authenticatedRequest(endpoint, { method: 'GET' });
  pendingRequests.set(cacheKey, requestPromise);

  try {
    const response = await requestPromise;
    
    // Cache successful GET responses
    if (useCache && response.ok) {
      try {
        const data = await response.clone().json();
        requestCache.set(cacheKey, {
          data,
          timestamp: Date.now(),
          ttl: cacheTTL
        });
             } catch (jsonError) {
         // If we can't read the response body, don't cache it
         // Silently handle the error to avoid console pollution
       }
    }
    
    return response;
  } finally {
    pendingRequests.delete(cacheKey);
  }
};

/**
 * Makes a POST request to an authenticated endpoint
 * @param endpoint - The API endpoint
 * @param data - The data to send
 * @returns Promise with the response
 */
export const authenticatedPost = async (endpoint: string, data: any): Promise<Response> => {
  // Invalidate cache for POST requests
  invalidateCache();
  
  return authenticatedRequest(endpoint, {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

/**
 * Makes a PUT request to an authenticated endpoint
 * @param endpoint - The API endpoint
 * @param data - The data to send
 * @returns Promise with the response
 */
export const authenticatedPut = async (endpoint: string, data: any): Promise<Response> => {
  // Invalidate cache for PUT requests
  invalidateCache();
  
  return authenticatedRequest(endpoint, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

/**
 * Makes a DELETE request to an authenticated endpoint
 * @param endpoint - The API endpoint
 * @returns Promise with the response
 */
export const authenticatedDelete = async (endpoint: string): Promise<Response> => {
  // Invalidate cache for DELETE requests
  invalidateCache();
  
  return authenticatedRequest(endpoint, { method: 'DELETE' });
};

/**
 * Makes a PATCH request to an authenticated endpoint
 * @param endpoint - The API endpoint
 * @param data - The data to send
 * @returns Promise with the response
 */
export const authenticatedPatch = async (endpoint: string, data: any): Promise<Response> => {
  // Invalidate cache for PATCH requests
  invalidateCache();
  
  return authenticatedRequest(endpoint, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

/**
 * Invalidates the request cache
 */
export const invalidateCache = () => {
  requestCache.clear();
};

/**
 * Clears pending requests
 */
export const clearPendingRequests = () => {
  pendingRequests.clear();
};

/**
 * Deletes an inventory item by ID
 * @param itemId - The ID of the item to delete
 * @returns Promise with the response
 */
export const deleteInventoryItem = async (itemId: string): Promise<Response> => {
  return authenticatedDelete(`/inventory/${itemId}/`);
};

/**
 * Updates an inventory item by ID
 * @param itemId - The ID of the item to update
 * @param data - The updated item data
 * @returns Promise with the response
 */
export const updateInventoryItem = async (itemId: string, data: any): Promise<Response> => {
  return authenticatedPut(`/inventory/${itemId}/`, data);
};

/**
 * Fetches daily sales summary data for a specific date
 * @param date - The date in YYYY-MM-DD format
 * @returns Promise with the response
 */
export const fetchDailySalesSummary = async (date: string): Promise<Response> => {
  // Using GET method with query parameter instead of body
  return authenticatedRequest(`/sales/daily-sales-summary/?date=${date}`, {
    method: 'GET',
  });
};

/**
 * Fetches dashboard metrics data
 * @param period - The time period for metrics (weekly, monthly, yearly)
 * @returns Promise with the response
 */
export const fetchDashboardMetrics = async (period: 'weekly' | 'monthly' | 'yearly' = 'monthly'): Promise<Response> => {
  const accessToken = getAccessToken();
  
  try {
    // Use the exact endpoint URL as specified, defaulting to monthly
    const response = await fetch(`http://127.0.0.1:8000/api/dashboard/quick-actions/?period=${period}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
    });
    return response;
  } catch (error) {
    throw error;
  }
}; 

/**
 * Sends a password reset OTP to the user's email
 * @param email - The user's email address
 * @returns Promise with the response
 */
export const sendPasswordResetOtp = async (email: string): Promise<Response> => {
  const url = `${API_BASE_URL}/auth/password/reset/`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  });

  return response;
};

/**
 * Verifies OTP and resets the user's password
 * @param email - The user's email address
 * @param otp - The OTP received by the user
 * @param password - The new password
 * @param password2 - Confirmation of the new password
 * @returns Promise with the response
 */
export const verifyOtpAndResetPassword = async (
  email: string,
  otp: string,
  password: string,
  password2: string
): Promise<Response> => {
  const url = `${API_BASE_URL}/auth/password/reset/confirm/`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, otp, password, password2 }),
  });

  return response;
};

export async function fetchRevenueChart(period: string = 'monthly'): Promise<Response> {
  const accessToken = getAccessToken();
  
  if (!accessToken || isTokenExpired()) {
    clearAuthTokens();
    navigateToLogin();
    throw new Error('Authentication required');
  }

  const response = await fetch(`http://127.0.0.1:8000/api/dashboard/revenue-chart/?period=${period}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  return response;
}

/**
 * Fetches sales trend data for the dashboard
 * @param period - The time period for sales trend (weekly, monthly, yearly)
 * @returns Promise with the response
 */
export async function fetchSalesTrend(period: string = 'weekly'): Promise<Response> {
  const accessToken = getAccessToken();
  
  if (!accessToken || isTokenExpired()) {
    clearAuthTokens();
    navigateToLogin();
    throw new Error('Authentication required');
  }

  const response = await fetch(`http://127.0.0.1:8000/api/dashboard/sales-trend/?period=${period}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  return response;
}

/**
 * Fetches inventory distribution data for the dashboard
 * @returns Promise with the response
 */
export async function fetchInventoryDistribution(): Promise<Response> {
  const accessToken = getAccessToken();
  
  if (!accessToken || isTokenExpired()) {
    clearAuthTokens();
    navigateToLogin();
    throw new Error('Authentication required');
  }

  const response = await fetch(`http://127.0.0.1:8000/api/dashboard/inventory-distribution/`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  return response;
} 

/**
 * Creates multiple inventory items in bulk
 * @param items - Array of inventory items to create
 * @returns Promise with the response
 */
export const bulkCreateInventoryItems = async (items: any[]): Promise<Response> => {
  return authenticatedPost('/inventories/bulk-create/', { items });
}; 