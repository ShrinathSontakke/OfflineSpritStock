// Navigation utility for seamless client-side routing
// This allows utility functions to trigger navigation without full page reloads

type NavigationCallback = (path: string) => void;

let navigationCallback: NavigationCallback | null = null;

/**
 * Sets the navigation callback function
 * This should be called once when the app initializes
 */
export const setNavigationCallback = (callback: NavigationCallback): void => {
  navigationCallback = callback;
};

/**
 * Navigate to a specific path
 * Uses the navigation callback if available, otherwise falls back to window.location
 */
export const navigateTo = (path: string): void => {
  if (navigationCallback) {
    navigationCallback(path);
  } else {
    // Fallback for when navigation callback is not set
    window.location.pathname = path;
  }
};

/**
 * Navigate to login page
 */
export const navigateToLogin = (): void => {
  navigateTo('/login');
};

/**
 * Navigate to dashboard
 */
export const navigateToDashboard = (): void => {
  navigateTo('/dashboard');
};

/**
 * Navigate to inventory
 */
export const navigateToInventory = (): void => {
  navigateTo('/inventory');
};

/**
 * Navigate to sales
 */
export const navigateToSales = (): void => {
  navigateTo('/sales');
};

/**
 * Navigate to home
 */
export const navigateToHome = (): void => {
  navigateTo('/');
};
