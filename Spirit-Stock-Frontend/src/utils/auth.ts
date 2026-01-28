import { AuthResponse, User } from '../types';
import { navigateToLogin } from './navigation';

// Token storage keys
const ACCESS_TOKEN_KEY = 'spirit_stock_access_token';
const REFRESH_TOKEN_KEY = 'spirit_stock_refresh_token';
const USER_DATA_KEY = 'spirit_stock_user_data';
const TOKEN_EXPIRY_KEY = 'spirit_stock_token_expiry';

// Token expiration time in milliseconds (1 hour)
const TOKEN_EXPIRY_TIME = 60 * 60 * 1000;

// Event for token expiration
export const TOKEN_EXPIRED_EVENT = 'tokenExpired';

/**
 * Securely stores authentication tokens and user data
 * @param authResponse - The authentication response containing access token, refresh token, and user data
 */
export const storeAuthTokens = (authResponse: AuthResponse): void => {
  try {
    // Store access token
    localStorage.setItem(ACCESS_TOKEN_KEY, authResponse.access);
    
    // Store refresh token
    localStorage.setItem(REFRESH_TOKEN_KEY, authResponse.refresh);
    
    // Store user data
    localStorage.setItem(USER_DATA_KEY, JSON.stringify(authResponse.user));
    
    // Store token expiry time (30 minutes from now)
    const expiryTime = Date.now() + TOKEN_EXPIRY_TIME;
    localStorage.setItem(TOKEN_EXPIRY_KEY, expiryTime.toString());
    
    // Set up token expiration monitoring
    setupTokenExpirationMonitoring(expiryTime);
  } catch (error) {
    throw new Error('Failed to store authentication tokens');
  }
};

/**
 * Sets up monitoring for token expiration
 * @param expiryTime - The timestamp when the token expires
 */
const setupTokenExpirationMonitoring = (expiryTime: number): void => {
  const timeUntilExpiry = expiryTime - Date.now();
  
  if (timeUntilExpiry <= 0) {
    // Token is already expired
    handleTokenExpiration();
    return;
  }
  
  // Set timeout to handle token expiration
  setTimeout(() => {
    handleTokenExpiration();
  }, timeUntilExpiry);
  
  // Also check every minute to handle cases where the page is refreshed
  const checkInterval = setInterval(() => {
    const currentExpiry = localStorage.getItem(TOKEN_EXPIRY_KEY);
    if (!currentExpiry || Date.now() >= parseInt(currentExpiry)) {
      clearInterval(checkInterval);
      handleTokenExpiration();
    }
  }, 60000); // Check every minute
};

/**
 * Handles token expiration by clearing auth data and redirecting to login
 */
const handleTokenExpiration = (): void => {
  
  // Clear all authentication data
  clearAuthTokens();
  
  // Dispatch custom event for components to listen to
  window.dispatchEvent(new CustomEvent(TOKEN_EXPIRED_EVENT, {
    detail: { message: 'Your session has expired. Please log in again.' }
  }));
  
  // Add a delay before redirecting to ensure the alert is displayed and persisted
  setTimeout(() => {
    // Redirect to login page
    navigateToLogin();
  }, 2000); // 2 second delay to show the alert and persist state
};

/**
 * Checks if the current token is expired
 * @returns True if token is expired, false otherwise
 */
export const isTokenExpired = (): boolean => {
  try {
    const expiryTime = localStorage.getItem(TOKEN_EXPIRY_KEY);
    if (!expiryTime) {
      return true; // No expiry time means no valid token
    }
    
    return Date.now() >= parseInt(expiryTime);
  } catch (error) {
    return true;
  }
};

/**
 * Retrieves the access token from storage
 * @returns The access token or null if not found
 */
export const getAccessToken = (): string | null => {
  try {
    // Check if token is expired
    if (isTokenExpired()) {
      handleTokenExpiration();
      return null;
    }
    
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch (error) {
    return null;
  }
};

/**
 * Checks if access token exists without triggering redirects
 * @returns The access token or null if not found
 */
export const checkAccessToken = (): string | null => {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch (error) {
    return null;
  }
};

/**
 * Retrieves the refresh token from storage
 * @returns The refresh token or null if not found
 */
export const getRefreshToken = (): string | null => {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch (error) {
    return null;
  }
};

/**
 * Retrieves user data from storage
 * @returns The user data or null if not found
 */
export const getUserData = (): User | null => {
  try {
    const userData = localStorage.getItem(USER_DATA_KEY);
    return userData ? JSON.parse(userData) : null;
  } catch (error) {
    return null;
  }
};

/**
 * Checks if the user is authenticated
 * @returns True if access token exists and is not expired, false otherwise
 */
export const isAuthenticated = (): boolean => {
  const token = checkAccessToken();
  return token !== null && !isTokenExpired();
};

/**
 * Clears all authentication data from storage
 */
export const clearAuthTokens = (): void => {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_DATA_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
  } catch (error) {
    // Silently handle error
  }
};

/**
 * Updates the access token (useful for token refresh)
 * @param newAccessToken - The new access token
 */
export const updateAccessToken = (newAccessToken: string): void => {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, newAccessToken);
    
    // Update token expiry time
    const expiryTime = Date.now() + TOKEN_EXPIRY_TIME;
    localStorage.setItem(TOKEN_EXPIRY_KEY, expiryTime.toString());
    
    // Set up new token expiration monitoring
    setupTokenExpirationMonitoring(expiryTime);
  } catch (error) {
    throw new Error('Failed to update access token');
  }
};

/**
 * Initializes token expiration monitoring on app startup
 * This should be called when the app loads to check for existing tokens
 */
export const initializeTokenMonitoring = (): void => {
  try {
    const expiryTime = localStorage.getItem(TOKEN_EXPIRY_KEY);
    if (expiryTime) {
      setupTokenExpirationMonitoring(parseInt(expiryTime));
    }
  } catch (error) {
    // Silently handle error
  }
};

/**
 * Attempts to refresh the access token using the refresh token
 * This function can be used in the future when implementing refresh token functionality
 * @returns Promise with the new access token or null if refresh failed
 */
export const refreshAccessToken = async (): Promise<string | null> => {
  try {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      return null;
    }

    const response = await fetch('http://127.0.0.1:8000/api/auth/refresh/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refresh: refreshToken,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      if (data.access) {
        updateAccessToken(data.access);
        return data.access;
      }
    }

    // If refresh failed, clear all tokens
    clearAuthTokens();
    return null;
  } catch (error) {
    clearAuthTokens();
    return null;
  }
};

/**
 * Gets the remaining time until token expiration in milliseconds
 * @returns Time remaining in milliseconds, or 0 if expired
 */
export const getTokenExpiryTimeRemaining = (): number => {
  try {
    const expiryTime = localStorage.getItem(TOKEN_EXPIRY_KEY);
    if (!expiryTime) {
      return 0;
    }
    
    const remaining = parseInt(expiryTime) - Date.now();
    return Math.max(0, remaining);
  } catch (error) {
    return 0;
  }
}; 

/**
 * Logs out the user by clearing authentication data and redirecting to login
 */
export const logout = (): void => {
  clearAuthTokens();
  navigateToLogin();
}; 