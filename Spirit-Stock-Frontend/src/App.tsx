import React, { useEffect, useState } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { TokenExpirationHandler } from "./components/TokenExpirationHandler";
import { HomePage } from "./pages/HomePage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import { DashboardPage } from "./pages/DashboardPage";
import { InventoryPage } from "./pages/InventoryPage";
import { SalesPage } from "./pages/SalesPage";
import { initializeTokenMonitoring } from "./utils/auth";
import { setNavigationCallback } from "./utils/navigation";

// Create stats data inline since it's not exported from data.ts
const stats = {
  totalItems: 0,
  lowStock: 0,
  totalValue: 0,
  categories: {},
};

const App: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Initialize token monitoring on app startup
  useEffect(() => {
    initializeTokenMonitoring();
  }, []);

  // Set navigation callback for utility functions
  useEffect(() => {
    setNavigationCallback(navigate);
  }, [navigate]);

  const showHeaderSidebar = (path: string) => {
    return path !== "/" && path !== "/login" && path !== "/register" && path !== "/forgot-password";
  };

  const isAuthPage = path === "/login" || path === "/register" || path === "/forgot-password";

  return (
    <TokenExpirationHandler>
      <div className={isAuthPage ? "h-screen overflow-hidden" : "min-h-screen bg-gray-50"}>
        {showHeaderSidebar(path) && <Header onMenuToggle={() => setIsMenuOpen(!isMenuOpen)} isMenuOpen={isMenuOpen} />}
        {!isAuthPage && (
          <main className={path === "/" ? "" : "px-4 py-8"}>
            <div className={path === "/" ? "" : "container mx-auto"}>
              <Routes>
                <Route path="/" element={<HomePage onGetStarted={() => navigate("/login")} />} />
                <Route 
                  path="/dashboard" 
                  element={
                    <ProtectedRoute>
                      <DashboardPage stats={stats} />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/inventory" 
                  element={
                    <ProtectedRoute>
                      <InventoryPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/sales" 
                  element={
                    <ProtectedRoute>
                      <SalesPage inventory={[]} />
                    </ProtectedRoute>
                  } 
                />
              </Routes>
            </div>
          </main>
        )}
        {isAuthPage && (
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Routes>
        )}
        {showHeaderSidebar(path) && (
          <Sidebar 
            currentPage={
              path === "/dashboard"
                ? "dashboard"
                : path === "/inventory"
                ? "inventory"
                : path === "/sales"
                ? "sales"
                : ""
            }
            onPageChange={(page) => {
              navigate(`/${page === "home" ? "" : page}`);
            }}
          />
        )}
      </div>
    </TokenExpirationHandler>
  );
};

const AppWrapper: React.FC = () => {
  return (
    <Router>
      <App />
    </Router>
  );
};

export default AppWrapper;
