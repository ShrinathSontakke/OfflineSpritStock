import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FiMail, FiLock, FiKey, FiArrowRight, FiAlertTriangle } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import { GlassWater } from "lucide-react";
import { storeAuthTokens, isAuthenticated } from "../utils/auth";
import { AuthResponse } from "../types";
import loginBg from "../assets/login.jpg";

// Lazy load the background image
const BackgroundImage = lazy(() => Promise.resolve({ default: () => (
  <div 
    className="absolute inset-0 bg-cover bg-center transform scale-105 transition-transform duration-10000 ease-out"
    style={{ backgroundImage: `url(${loginBg})` }}
  />
)}));

type LoginStep = "credentials" | "otp";

// Memoized animation variants
const formVariants = {
  hidden: { opacity: 0, x: -30 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.5, type: "spring", bounce: 0.4 } },
  exit: { opacity: 0, x: 30, transition: { duration: 0.3, type: "spring", bounce: 0.2 } },
};

// Memoized background elements
const BackgroundElements = React.memo(() => (
  <div className="absolute inset-0 overflow-hidden">
    <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
    <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-pink-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
    <div className="absolute top-40 left-40 w-80 h-80 bg-blue-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
  </div>
));

BackgroundElements.displayName = 'BackgroundElements';

const Login: React.FC = React.memo(() => {
  const [step, setStep] = useState<LoginStep>("credentials");
  const [email, setEmail] = useState("shri2sontakke@gmail.com");
  const [password, setPassword] = useState("Password123!");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  
  // Get the intended destination from location state
  const from = location.state?.from?.pathname || "/dashboard";
  
  // Redirect authenticated users away from login page
  useEffect(() => {
    if (isAuthenticated()) {
      navigate(from, { replace: true });
    }
  }, [navigate, from]);

  // Memoized form change handlers
  const handleEmailChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
  }, []);

  const handlePasswordChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
  }, []);

  const handleOtpChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setOtp(e.target.value);
  }, []);

  // Memoized navigation handlers
  const navigateToHome = useCallback(() => navigate("/"), [navigate]);
  const navigateToRegister = useCallback(() => navigate("/register"), [navigate]);
  const navigateToForgotPassword = useCallback(() => navigate("/forgot-password"), [navigate]);

  // Memoized credential submission handler
  const handleCredentialSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    if (!email || !password) {
      setError("Please enter both email and password.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/api/auth/login/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email,
          password: password,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Store any tokens or user data if provided in the response
        if (data.token) {
          localStorage.setItem("token", data.token);
        }
        if (data.user) {
          localStorage.setItem("user", JSON.stringify(data.user));
        }
        setStep("otp");
      } else {
        // Handle different types of errors
        if (data.error) {
          setError(data.error);
        } else if (data.message) {
          setError(data.message);
        } else if (data.detail) {
          setError(data.detail);
        } else {
          setError("Login failed. Please check your credentials.");
        }
      }
    } catch (err) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [email, password]);

  // Memoized OTP submission handler
  const handleOtpSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    if (!otp) {
      setError("Please enter the OTP.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/api/auth/login/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email,
          otp: otp,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Validate the response structure
        if (!data.access || !data.refresh || !data.user) {
          setError("Invalid response format from server.");
          return;
        }

        try {
          // Store authentication tokens securely using the utility function
          const authResponse: AuthResponse = {
            access: data.access,
            refresh: data.refresh,
            user: data.user
          };
          
          storeAuthTokens(authResponse);
          
          // Navigate to the intended page or dashboard after successful authentication
          navigate(from, { replace: true });
        } catch (storageError) {
          setError("Failed to store authentication data. Please try again.");
        }
      } else {
        // Handle different types of errors
        if (data.error) {
          setError(data.error);
        } else if (data.message) {
          setError(data.message);
        } else if (data.detail) {
          setError(data.detail);
        } else {
          setError("Invalid OTP. Please try again.");
        }
      }
    } catch (err) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [otp, email, navigate, from]);

  // Memoized form rendering functions
  const renderCredentialStep = useMemo(() => (
    <motion.form
      key="credentials"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onSubmit={handleCredentialSubmit}
      className="space-y-4"
    >
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-semibold text-gray-700 flex items-center">
          <FiMail className="w-4 h-4 mr-2 text-purple-500" />
          Email Address
        </label>
        <div className="relative group">
          <input 
            id="email" 
            type="email" 
            required 
            value={email} 
            onChange={handleEmailChange} 
            className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-xl py-3 px-4 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
            placeholder="you@example.com" 
          />
          <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-semibold text-gray-700 flex items-center">
          <FiLock className="w-4 h-4 mr-2 text-purple-500" />
          Password
        </label>
        <div className="relative group">
          <input 
            id="password" 
            type="password" 
            required 
            value={password} 
            onChange={handlePasswordChange} 
            className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-xl py-3 px-4 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
            placeholder="••••••••" 
          />
          <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
        </div>
      </div>
      <button 
        type="submit" 
        disabled={loading} 
        className="w-full group relative overflow-hidden flex items-center justify-center rounded-xl bg-gradient-to-r from-purple-600 via-purple-700 to-pink-600 py-3 px-6 text-white font-semibold hover:from-purple-700 hover:via-purple-800 hover:to-pink-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <span className="relative">{loading ? "Signing In..." : "Continue"}</span>
        {!loading && <FiArrowRight className="relative ml-2 h-5 w-5 transform group-hover:translate-x-1 transition-transform" />}
      </button>
    </motion.form>
  ), [email, password, loading, handleCredentialSubmit, handleEmailChange, handlePasswordChange]);

  const renderOtpStep = useMemo(() => (
    <motion.form
      key="otp"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onSubmit={handleOtpSubmit}
      className="space-y-4"
    >
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full mb-4">
          <FiKey className="w-8 h-8 text-white" />
        </div>
        <p className="text-sm text-gray-600">An OTP has been sent to <strong className="text-gray-900">{email}</strong>.</p>
        <div className="inline-flex items-center px-3 py-2 bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg">
          <span className="text-xs text-purple-700 font-medium">Check your email for the verification code</span>
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="otp" className="text-sm font-semibold text-gray-700 flex items-center justify-center">
          <FiKey className="w-4 h-4 mr-2 text-purple-500" />
          One-Time Password
        </label>
        <div className="relative group">
          <input 
            id="otp" 
            type="text" 
            maxLength={6} 
            required 
            value={otp} 
            onChange={handleOtpChange} 
            className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-xl py-3 px-4 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 shadow-lg hover:shadow-xl text-center text-lg tracking-widest font-mono" 
            placeholder="Enter 6-digit code" 
          />
          <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
        </div>
      </div>
      <button 
        type="submit" 
        disabled={loading} 
        className="w-full group relative overflow-hidden flex justify-center rounded-xl bg-gradient-to-r from-green-600 via-green-700 to-emerald-600 py-3 px-6 text-white font-semibold hover:from-green-700 hover:via-green-800 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <span className="relative">{loading ? "Verifying..." : "Verify & Login"}</span>
      </button>
    </motion.form>
  ), [email, otp, loading, handleOtpSubmit, handleOtpChange]);

  // Memoized step content
  const stepContent = useMemo(() => ({
    credentials: {
      title: "Welcome Back",
      description: "Sign in to access your inventory dashboard."
    },
    otp: {
      title: "Two-Factor Security",
      description: "Enter the code sent to your device."
    }
  }), []);

  return (
    <div className="h-screen w-full bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 font-sans text-gray-900 flex overflow-hidden relative">
      {/* Animated background elements */}
      <BackgroundElements />

      {/* Background Image Section (Left Side) */}
      <div className="hidden lg:block lg:w-1/2 bg-cover bg-center relative overflow-hidden">
        {/* Base Image */}
        <Suspense fallback={null}>
          <BackgroundImage />
        </Suspense>
        
        {/* Premium Gradient Overlays */}
        <div className="absolute inset-0 bg-gradient-to-br from-purple-900/40 via-pink-900/30 to-blue-900/40"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-purple-600/20 via-transparent to-pink-600/20"></div>
        
        {/* Subtle Vignette Effect */}
        <div className="absolute inset-0 bg-radial-gradient from-transparent via-transparent to-black/30"></div>
        
        {/* Animated Light Effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent animate-pulse"></div>
        
        {/* Premium Border Glow */}
        <div className="absolute inset-0 border-r-2 border-purple-500/20 shadow-2xl"></div>
        
        {/* Content Overlay for Better Text Readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/40"></div>
        
        {/* Subtle Noise Texture */}
        <div className="absolute inset-0 opacity-10 mix-blend-overlay">
          <div className="w-full h-full bg-gradient-to-br from-white/20 via-transparent to-black/20"></div>
        </div>
      </div>

      {/* Form Section (Right Side) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 md:p-8 relative z-10">
        <div className="w-full max-w-sm">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8"
          >
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={navigateToHome}
              className="inline-flex items-center space-x-3 text-gray-900 hover:text-purple-600 transition-colors duration-300 group mb-6"
            >
              <div className="relative">
                <GlassWater className="h-8 w-8 text-purple-600 transition-transform group-hover:scale-110" />
                <div className="absolute inset-0 bg-purple-600 rounded-full opacity-20 blur-md group-hover:opacity-30 transition-opacity"></div>
              </div>
              <span className="text-2xl font-bold tracking-tight bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                Spirit-Stock
              </span>
            </motion.button>
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-3xl font-bold tracking-tight text-gray-900 mb-3"
            >
              {stepContent[step].title}
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base text-gray-600"
            >
              {stepContent[step].description}
            </motion.p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="bg-white/70 backdrop-blur-md rounded-2xl p-6 shadow-2xl border border-white/20"
          >
            <AnimatePresence mode="wait">
              {step === "credentials" ? renderCredentialStep : renderOtpStep}
            </AnimatePresence>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 flex items-center space-x-3 text-sm text-red-600 bg-red-50/80 backdrop-blur-sm p-3 rounded-xl border border-red-200/50"
              >
                <FiAlertTriangle className="flex-shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </motion.div>

          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-6 text-center"
          >
            <button 
              onClick={navigateToRegister} 
              className="text-sm font-medium text-purple-600 hover:text-purple-700 transition-colors hover:underline"
            >
              Don't have an account? <span className="font-semibold">Sign up</span>
            </button>
            <div className="mt-2">
              <button 
                onClick={navigateToForgotPassword} 
                className="text-sm font-medium text-gray-600 hover:text-gray-700 transition-colors hover:underline"
              >
                Forgot your password? <span className="font-semibold">Reset it</span>
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
});

Login.displayName = 'Login';

export default Login;
