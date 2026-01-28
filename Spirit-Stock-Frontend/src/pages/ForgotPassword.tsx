import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiMail, FiLock, FiKey, FiArrowRight, FiAlertTriangle, FiCheckCircle, FiEye, FiEyeOff } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import { GlassWater } from "lucide-react";
import { sendPasswordResetOtp, verifyOtpAndResetPassword } from "../utils/api";
import { PasswordResetOtpResponse, PasswordResetConfirmResponse } from "../types";
import forgotBg from "../assets/forgot.jpg";

type ForgotPasswordStep = "email" | "otp" | "password" | "success";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } },
};

const formVariants = {
  hidden: { opacity: 0, x: -30 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.5, type: "spring", bounce: 0.4 } },
  exit: { opacity: 0, x: 30, transition: { duration: 0.3, type: "spring", bounce: 0.2 } },
};

const ForgotPassword: React.FC = () => {
  const [step, setStep] = useState<ForgotPasswordStep>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();

  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3000); // Auto-dismiss after 3 seconds
  };

  // Helper function to extract error message from API response
  const extractErrorMessage = (errorData: any): string => {
    // Handle non-field errors (e.g., "Invalid OTP")
    if (errorData.non_field_errors && Array.isArray(errorData.non_field_errors)) {
      return errorData.non_field_errors[0]; // Return the first non-field error
    }
    
    // Handle field-specific errors (e.g., email, otp, password)
    const fieldErrors = ['email', 'otp', 'password', 'password2'];
    for (const field of fieldErrors) {
      if (errorData[field] && Array.isArray(errorData[field])) {
        return errorData[field][0]; // Return the first error for the field
      }
    }
    
    // Handle general error messages
    if (errorData.message) {
      return errorData.message;
    }
    
    if (errorData.error) {
      return errorData.error;
    }
    
    // Fallback error message
    return "An error occurred. Please try again.";
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    
    if (!email) {
      setError("Please enter your email address.");
      setLoading(false);
      return;
    }

    try {
      const response = await sendPasswordResetOtp(email);
      
      if (response.ok) {
        const data: PasswordResetOtpResponse = await response.json();
        setSuccess(data.message);
        setStep("otp");
        setError(null); // Clear any previous errors
      } else {
        const errorData = await response.json();
        setError(extractErrorMessage(errorData));
      }
    } catch (error) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    
    if (!otp) {
      setError("Please enter the OTP.");
      setLoading(false);
      return;
    }

    // For OTP verification step, we'll just validate the OTP format
    // and move to the password step. The actual API call will be made
    // in the password step with both OTP and new password.
    if (otp.length === 6 && /^\d+$/.test(otp)) {
      setStep("password");
      setError(null);
    } else {
      setError("Please enter a valid 6-digit OTP.");
    }
    setLoading(false);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    
    if (!newPassword || !confirmPassword) {
      setError("Please fill in all password fields.");
      setLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      setLoading(false);
      return;
    }

    try {
      const response = await verifyOtpAndResetPassword(email, otp, newPassword, confirmPassword);
      
      if (response.ok) {
        const data: PasswordResetConfirmResponse = await response.json();
        setSuccess(data.message);
        setStep("success");
        setError(null); // Clear any previous errors
      } else {
        const errorData = await response.json();
        setError(extractErrorMessage(errorData));
      }
    } catch (error) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const renderEmailStep = () => (
    <motion.form
      key="email"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onSubmit={handleEmailSubmit}
      className="space-y-4"
    >
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full mb-4">
          <FiMail className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Reset Your Password</h3>
        <p className="text-sm text-gray-600">Enter your email address to receive a verification code.</p>
      </div>
      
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
            onChange={(e) => {
              setEmail(e.target.value);
              setSuccess(null);
              setError(null);
            }} 
            className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
            placeholder="you@example.com" 
          />
          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
        </div>
      </div>
      
      <button 
        type="submit" 
        disabled={loading} 
        className="w-full group relative overflow-hidden flex items-center justify-center rounded-lg bg-gradient-to-r from-purple-600 via-purple-700 to-pink-600 py-2.5 px-6 text-sm font-semibold text-white hover:from-purple-700 hover:via-purple-800 hover:to-pink-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <span className="relative">{loading ? "Sending..." : "Send Reset Code"}</span>
        {!loading && <FiArrowRight className="relative ml-2 h-4 w-4 transform group-hover:translate-x-1 transition-transform" />}
      </button>
    </motion.form>
  );

  const renderOtpStep = () => (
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
                 <h3 className="text-lg font-semibold text-gray-900">Enter Verification Code</h3>
         <p className="text-sm text-gray-600">We've sent a code to <strong className="text-gray-900">{email}</strong></p>
      </div>
      
      <div className="space-y-2">
        <label htmlFor="otp" className="text-sm font-semibold text-gray-700 flex items-center justify-center">
          <FiKey className="w-4 h-4 mr-2 text-purple-500" />
          Verification Code
        </label>
        <div className="relative group">
          <input 
            id="otp" 
            type="text" 
            maxLength={6} 
            required 
            value={otp} 
            onChange={(e) => {
              setOtp(e.target.value);
              setSuccess(null);
              setError(null);
            }} 
            className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl text-center text-lg tracking-widest font-mono" 
            placeholder="Enter 6-digit code" 
          />
          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
        </div>
      </div>
      
      <button 
        type="submit" 
        disabled={loading} 
        className="w-full group relative overflow-hidden flex items-center justify-center rounded-lg bg-gradient-to-r from-green-600 via-green-700 to-emerald-600 py-2.5 px-6 text-sm font-semibold text-white hover:from-green-700 hover:via-green-800 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <span className="relative">{loading ? "Verifying..." : "Verify Code"}</span>
        {!loading && <FiArrowRight className="relative ml-2 h-4 w-4 transform group-hover:translate-x-1 transition-transform" />}
      </button>
      
      {/* OTP Help Options - Positioned below the submit button for better UX */}
      <div className="text-center space-y-3 pt-2">
        <div className="flex flex-col space-y-2">
          <button
            type="button"
                         onClick={async () => {
               setLoading(true);
               setError(null);
               try {
                 const response = await sendPasswordResetOtp(email);
                 if (response.ok) {
                   const data: PasswordResetOtpResponse = await response.json();
                   showToast("OTP resent successfully!", "success");
                 } else {
                   const errorData = await response.json();
                   setError(extractErrorMessage(errorData));
                 }
               } catch (error) {
                 setError("Failed to resend OTP. Please try again.");
               } finally {
                 setLoading(false);
               }
             }}
            disabled={loading}
            className="text-sm text-blue-600 hover:text-blue-700 underline disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 font-medium"
          >
            Didn't receive the code? Resend
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setOtp("");
              setError(null);
              setSuccess(null);
            }}
            className="text-sm text-gray-500 hover:text-gray-700 underline transition-colors duration-200 font-medium"
          >
            Use a different email address
          </button>
        </div>
      </div>
    </motion.form>
  );

  const renderPasswordStep = () => (
    <motion.form
      key="password"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onSubmit={handlePasswordSubmit}
      className="space-y-4"
    >
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full mb-4">
          <FiLock className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Set New Password</h3>
        <p className="text-sm text-gray-600">Create a strong password for your account.</p>
        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setStep("otp");
              setNewPassword("");
              setConfirmPassword("");
              setError(null);
              setSuccess(null);
            }}
            className="text-xs text-gray-500 hover:text-gray-700 underline transition-colors duration-200"
          >
            Re-enter OTP
          </button>
        </div>
      </div>
      
      <div className="space-y-2">
        <label htmlFor="newPassword" className="text-sm font-semibold text-gray-700 flex items-center">
          <FiLock className="w-4 h-4 mr-2 text-purple-500" />
          New Password
        </label>
                 <div className="relative group">
           <input 
             id="newPassword" 
             type={showNewPassword ? "text" : "password"}
             required 
             value={newPassword} 
             onChange={(e) => {
               setNewPassword(e.target.value);
               setSuccess(null);
               setError(null);
             }} 
             className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 pr-12 pl-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
             placeholder="••••••••" 
           />
           <button
             type="button"
             onClick={() => setShowNewPassword(!showNewPassword)}
             className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors duration-200 focus:outline-none focus:text-gray-600"
             aria-label={showNewPassword ? "Hide password" : "Show password"}
           >
             {showNewPassword ? (
               <FiEyeOff className="w-5 h-5" />
             ) : (
               <FiEye className="w-5 h-5" />
             )}
           </button>
           <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
         </div>
      </div>
      
      <div className="space-y-2">
        <label htmlFor="confirmPassword" className="text-sm font-semibold text-gray-700 flex items-center">
          <FiLock className="w-4 h-4 mr-2 text-purple-500" />
          Confirm Password
        </label>
                 <div className="relative group">
           <input 
             id="confirmPassword" 
             type={showConfirmPassword ? "text" : "password"}
             required 
             value={confirmPassword} 
             onChange={(e) => {
               setConfirmPassword(e.target.value);
               setSuccess(null);
               setError(null);
             }} 
             className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 pr-12 pl-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
             placeholder="••••••••" 
           />
           <button
             type="button"
             onClick={() => setShowConfirmPassword(!showConfirmPassword)}
             className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors duration-200 focus:outline-none focus:text-gray-600"
             aria-label={showConfirmPassword ? "Hide password" : "Show password"}
           >
             {showConfirmPassword ? (
               <FiEyeOff className="w-5 h-5" />
             ) : (
               <FiEye className="w-5 h-5" />
             )}
           </button>
           <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
         </div>
      </div>
      
      <button 
        type="submit" 
        disabled={loading} 
        className="w-full group relative overflow-hidden flex items-center justify-center rounded-lg bg-gradient-to-r from-green-600 via-green-700 to-emerald-600 py-2.5 px-6 text-sm font-semibold text-white hover:from-green-700 hover:via-green-800 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <span className="relative">{loading ? "Updating..." : "Update Password"}</span>
        {!loading && <FiArrowRight className="relative ml-2 h-4 w-4 transform group-hover:translate-x-1 transition-transform" />}
      </button>
    </motion.form>
  );

  const renderSuccessStep = () => (
    <motion.div
      key="success"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      className="text-center space-y-4"
    >
      <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full mb-4">
        <FiCheckCircle className="w-8 h-8 text-white" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900">Password Reset Successful!</h3>
      <p className="text-sm text-gray-600">Your password has been updated successfully. You can now sign in with your new password.</p>
      
      <button 
        onClick={() => navigate("/login")} 
        className="w-full group relative overflow-hidden flex items-center justify-center rounded-lg bg-gradient-to-r from-purple-600 via-purple-700 to-pink-600 py-2.5 px-6 text-sm font-semibold text-white hover:from-purple-700 hover:via-purple-800 hover:to-pink-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <span className="relative">Sign In</span>
        <FiArrowRight className="relative ml-2 h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
      </button>
    </motion.div>
  );

     return (
     <div className="h-screen w-full bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 font-sans text-gray-900 flex overflow-hidden relative">
       {/* Toast Notification */}
       <AnimatePresence>
         {toast && (
           <motion.div
             initial={{ opacity: 0, y: -50, scale: 0.9 }}
             animate={{ opacity: 1, y: 0, scale: 1 }}
             exit={{ opacity: 0, y: -50, scale: 0.9 }}
             transition={{ duration: 0.3, type: "spring", bounce: 0.4 }}
             className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-3 rounded-lg shadow-lg backdrop-blur-sm border ${
               toast.type === 'success' 
                 ? 'bg-green-50/90 border-green-200 text-green-800' 
                 : 'bg-red-50/90 border-red-200 text-red-800'
             }`}
           >
             <div className="flex items-center space-x-2">
               {toast.type === 'success' ? (
                 <FiCheckCircle className="w-5 h-5 text-green-600" />
               ) : (
                 <FiAlertTriangle className="w-5 h-5 text-red-600" />
               )}
               <span className="font-medium text-sm">{toast.message}</span>
             </div>
           </motion.div>
         )}
       </AnimatePresence>
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-pink-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-40 left-40 w-80 h-80 bg-blue-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      {/* Background Image Section (Left Side) */}
      <div className="hidden lg:block lg:w-1/2 bg-cover bg-center relative overflow-hidden">
        {/* Base Image */}
        <div 
          className="absolute inset-0 bg-cover bg-center transform scale-105 transition-transform duration-10000 ease-out"
          style={{ backgroundImage: `url(${forgotBg})` }}
        />
        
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
        <div className="w-full max-w-lg">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="text-center mb-6"
          >
            <motion.button
              variants={itemVariants}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate("/")}
              className="inline-flex items-center space-x-3 text-gray-900 hover:text-purple-600 transition-colors duration-300 group mb-4"
            >
              <div className="relative">
                <GlassWater className="h-6 w-6 text-purple-600 transition-transform group-hover:scale-110" />
                <div className="absolute inset-0 bg-purple-600 rounded-full opacity-20 blur-md group-hover:opacity-30 transition-opacity"></div>
              </div>
              <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                Spirit-Stock
              </span>
            </motion.button>
            <motion.h1 variants={itemVariants} className="text-2xl font-bold tracking-tight text-gray-900 mb-2">
              Forgot Password
            </motion.h1>
            <motion.p variants={itemVariants} className="text-sm text-gray-600">
              Reset your password to regain access to your account.
            </motion.p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="bg-white/70 backdrop-blur-md rounded-xl p-6 shadow-2xl border border-white/20"
          >
            <AnimatePresence mode="wait">
              {step === "email" && renderEmailStep()}
              {step === "otp" && renderOtpStep()}
              {step === "password" && renderPasswordStep()}
              {step === "success" && renderSuccessStep()}
            </AnimatePresence>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-4 flex items-start space-x-3 text-sm text-red-700 bg-red-50/90 backdrop-blur-sm p-4 rounded-lg border border-red-300/50 shadow-sm"
              >
                <FiAlertTriangle className="flex-shrink-0 mt-0.5 text-red-600" />
                <div className="flex-1">
                  <p className="font-medium text-red-800 mb-1">Error</p>
                  <p className="text-red-700 mb-3">{error}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setError(null);
                        setSuccess(null);
                      }}
                      className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1 rounded-md transition-colors duration-200"
                    >
                      Dismiss
                    </button>
                    {step === "email" && (
                      <button
                        onClick={() => {
                          setError(null);
                          setSuccess(null);
                          setEmail("");
                        }}
                        className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1 rounded-md transition-colors duration-200"
                      >
                        Try Different Email
                      </button>
                    )}
                    {step === "otp" && (
                      <button
                        onClick={() => {
                          setError(null);
                          setSuccess(null);
                          setOtp("");
                        }}
                        className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1 rounded-md transition-colors duration-200"
                      >
                        Try Again
                      </button>
                    )}
                    {step === "password" && (
                      <button
                        onClick={() => {
                          setError(null);
                          setSuccess(null);
                          setNewPassword("");
                          setConfirmPassword("");
                        }}
                        className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1 rounded-md transition-colors duration-200"
                      >
                        Try Again
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
            
            {success && step === "email" && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-4 flex items-center space-x-2 text-sm text-green-600 bg-green-50/80 backdrop-blur-sm p-3 rounded-lg border border-green-200/50"
              >
                <FiCheckCircle className="flex-shrink-0" />
                <span>{success}</span>
              </motion.div>
            )}
            
            {success && step === "password" && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-4 flex items-center space-x-2 text-sm text-green-600 bg-green-50/80 backdrop-blur-sm p-3 rounded-lg border border-green-200/50"
              >
                <FiCheckCircle className="flex-shrink-0" />
                <span>{success}</span>
              </motion.div>
            )}
          </motion.div>

          <motion.div 
            initial={{opacity: 0}} 
            animate={{opacity: 1}} 
            transition={{delay: 0.5}} 
            className="mt-4 text-center"
          >
            <button onClick={() => navigate("/login")} className="text-sm font-medium text-purple-600 hover:text-purple-700 transition-colors hover:underline">
              Remember your password? <span className="font-semibold">Sign in</span>
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword; 