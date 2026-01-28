import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiAlertTriangle, FiX } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { TOKEN_EXPIRED_EVENT } from '../utils/auth';

interface TokenExpirationHandlerProps {
  children: React.ReactNode;
}

// Storage key for persisting alert state
const ALERT_STORAGE_KEY = 'spirit_stock_expiration_alert';

export const TokenExpirationHandler: React.FC<TokenExpirationHandlerProps> = ({ children }) => {
  const [showExpirationAlert, setShowExpirationAlert] = useState(false);
  const [expirationMessage, setExpirationMessage] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    // Check if there's a persisted alert on component mount
    const checkPersistedAlert = () => {
      try {
        const persistedAlert = localStorage.getItem(ALERT_STORAGE_KEY);
        if (persistedAlert) {
          const alertData = JSON.parse(persistedAlert);
          setExpirationMessage(alertData.message);
          setShowExpirationAlert(true);
          
          // Clear the persisted alert after showing it
          localStorage.removeItem(ALERT_STORAGE_KEY);
          
          // Auto-hide the alert after 5 seconds
          setTimeout(() => {
            setShowExpirationAlert(false);
          }, 5000);
        }
      } catch (error) {
        console.error('Error checking persisted alert:', error);
      }
    };

    const handleTokenExpiration = (event: CustomEvent) => {
      setExpirationMessage(event.detail.message);
      setShowExpirationAlert(true);
      
      // Persist the alert state so it shows after redirect
      try {
        localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify({
          message: event.detail.message,
          timestamp: Date.now()
        }));
      } catch (error) {
        console.error('Error persisting alert state:', error);
      }
      
      // Auto-hide the alert after 5 seconds
      setTimeout(() => {
        setShowExpirationAlert(false);
      }, 5000);
    };

    // Check for persisted alert first
    checkPersistedAlert();

    // Listen for token expiration events
    window.addEventListener(TOKEN_EXPIRED_EVENT, handleTokenExpiration as EventListener);

    return () => {
      window.removeEventListener(TOKEN_EXPIRED_EVENT, handleTokenExpiration as EventListener);
    };
  }, []);

  const handleDismissAlert = () => {
    setShowExpirationAlert(false);
  };

  const handleGoToLogin = () => {
    setShowExpirationAlert(false);
    navigate('/login');
  };

  return (
    <>
      {children}
      
      <AnimatePresence>
        {showExpirationAlert && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-md"
          >
            <div className="bg-red-50 border border-red-200 rounded-lg shadow-lg p-4 mx-4">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <FiAlertTriangle className="h-5 w-5 text-red-400" />
                </div>
                <div className="ml-3 flex-1">
                  <h3 className="text-sm font-medium text-red-800">
                    Session Expired
                  </h3>
                  <p className="mt-1 text-sm text-red-700">
                    {expirationMessage}
                  </p>
                  <div className="mt-3 flex space-x-2">
                    <button
                      onClick={handleGoToLogin}
                      className="bg-red-600 text-white px-3 py-1.5 text-xs font-medium rounded-md hover:bg-red-700 transition-colors"
                    >
                      Go to Login
                    </button>
                    <button
                      onClick={handleDismissAlert}
                      className="bg-red-100 text-red-700 px-3 py-1.5 text-xs font-medium rounded-md hover:bg-red-200 transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <div className="ml-3 flex-shrink-0">
                  <button
                    onClick={handleDismissAlert}
                    className="text-red-400 hover:text-red-600 transition-colors"
                  >
                    <FiX className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}; 