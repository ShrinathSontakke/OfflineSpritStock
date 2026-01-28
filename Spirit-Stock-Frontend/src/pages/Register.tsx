import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { FiUser, FiMail, FiLock, FiArrowRight, FiAlertTriangle, FiHome, FiUserCheck, FiChevronDown } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import { GlassWater } from "lucide-react";
import { isAuthenticated } from "../utils/auth";
import CustomDropdown from "../components/CustomDropdown";
import signupBg from "../assets/signup.jpg";

// Lazy load the background image
const BackgroundImage = lazy(() => Promise.resolve({ default: () => (
  <div 
    className="absolute inset-0 bg-cover bg-center transform scale-105 transition-transform duration-10000 ease-out"
    style={{ backgroundImage: `url(${signupBg})` }}
  />
)}));

type RegisterStep = "form" | "verification" | "success";

// Memoized animation variants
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

// Memoized background elements
const BackgroundElements = React.memo(() => (
  <div className="absolute inset-0 overflow-hidden">
    <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
    <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-pink-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
    <div className="absolute top-40 left-40 w-80 h-80 bg-blue-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
  </div>
));

BackgroundElements.displayName = 'BackgroundElements';

const Register: React.FC = React.memo(() => {
  const [step, setStep] = useState<RegisterStep>("form");
  const [form, setForm] = useState({
    firstName: "Mad",
    lastName: "Max",
    userName: "MadMax",
    shopName: "Default Shop",
    email: "shri2sontakke@gmail.com",
    role: "",
    password: "Password123!",
    confirmPassword: "Password123!",
  });
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [shopNames, setShopNames] = useState<string[]>([]);
  const [loadingShops, setLoadingShops] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();
  
  // Memoized shop names for dropdown
  const shopNameOptions = useMemo(() => 
    shopNames.map(name => ({
      value: name,
      label: name
    })), [shopNames]
  );

  // Memoized role options
  const roleOptions = useMemo(() => [
    { value: "shop_owner", label: "Shop Owner" },
    { value: "manager", label: "Manager" },
  ], []);

  // Optimized API call with AbortController
  const fetchShopNames = useCallback(async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    try {
      setLoadingShops(true);
      const response = await fetch("http://127.0.0.1:8000/api/auth/shop-names/", {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data && Array.isArray(data.data)) {
          const names = data.data.map((item: any) => item.shop_name);
          setShopNames(names);
        } else {
          setShopNames([]);
        }
      } else {
        setShopNames([]);
      }
    } catch (err) {
      setShopNames([]);
    } finally {
      setLoadingShops(false);
    }
  }, []);

  // Fetch shop names on mount
  useEffect(() => {
    fetchShopNames();
  }, [fetchShopNames]);

  // Memoized form change handler
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }, []);

  // Memoized role change handler
  const handleRoleChange = useCallback((value: string) => {
    setForm(prev => ({ ...prev, role: value, shopName: "" }));
  }, []);

  // Memoized shop name change handler
  const handleShopNameChange = useCallback((value: string) => {
    setForm(prev => ({ ...prev, shopName: value }));
  }, []);

  // Memoized password visibility toggles
  const togglePasswordVisibility = useCallback(() => {
    setShowPassword(prev => !prev);
  }, []);

  const toggleConfirmPasswordVisibility = useCallback(() => {
    setShowConfirmPassword(prev => !prev);
  }, []);

  // Memoized navigation handlers
  const navigateToHome = useCallback(() => navigate("/"), [navigate]);
  const navigateToLogin = useCallback(() => navigate("/login"), [navigate]);

  // Memoized step titles and descriptions
  const stepContent = useMemo(() => ({
    form: {
      title: "Create Your Account",
      description: "Join us and take control of your inventory."
    },
    verification: {
      title: "Verify Your Email",
      description: "Enter the verification code sent to your email."
    },
    success: {
      title: "Account Created",
      description: "Your account has been successfully created and verified."
    }
  }), []);

  // Memoized form submission handler
  const handleRegister = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      setLoading(false);
      return;
    }

    if (!form.role) {
      setError("Please select a role.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/api/auth/register/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: form.email,
          username: form.userName,
          password: form.password,
          password2: form.confirmPassword,
          first_name: form.firstName,
          last_name: form.lastName,
          shop_name: form.shopName,
          role: form.role,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setStep("verification");
        setSuccess("Registration successful! Please check your email for verification code.");
      } else {
        if (data.error) {
          setError(data.error);
        } else if (data.message) {
          setError(data.message);
        } else if (data.detail) {
          setError(data.detail);
        } else if (data.email) {
          setError(`Email: ${data.email.join(", ")}`);
        } else if (data.username) {
          setError(`Username: ${data.username.join(", ")}`);
        } else if (data.password) {
          setError(`Password: ${data.password.join(", ")}`);
        } else if (data.password2) {
          setError(`Confirm Password: ${data.password2.join(", ")}`);
        } else if (data.first_name) {
          setError(`First Name: ${data.first_name.join(", ")}`);
        } else if (data.last_name) {
          setError(`Last Name: ${data.last_name.join(", ")}`);
        } else if (data.shop_name) {
          setError(`Shop Name: ${data.shop_name.join(", ")}`);
        } else if (data.role) {
          setError(`Role: ${data.role.join(", ")}`);
        } else {
          setError("Registration failed. Please try again later.");
        }
      }
    } catch (err) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [form]);

  // Memoized OTP verification handler
  const handleOtpVerification = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!otp) {
      setError("Please enter the verification code.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/api/auth/register/verify/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: form.email,
          otp: otp,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setStep("success");
        setSuccess("Account verified successfully! Redirecting to login...");
        setTimeout(() => navigate("/login"), 2000);
      } else {
        if (data.error) {
          setError(data.error);
        } else if (data.message) {
          setError(data.message);
        } else if (data.detail) {
          setError(data.detail);
        } else if (data.email) {
          setError(`Email: ${data.email.join(", ")}`);
        } else if (data.otp) {
          setError(`OTP: ${data.otp.join(", ")}`);
        } else {
          setError("Verification failed. Please try again.");
        }
      }
    } catch (err) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [otp, form.email, navigate]);

  // Memoized form rendering functions
  const renderRegistrationForm = useMemo(() => (
    <motion.form
      key="registration"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onSubmit={handleRegister}
      className="space-y-4"
    >
      {/* Personal Information - Two Columns */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="firstName" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiUser className="w-4 h-4 mr-2 text-purple-500" />
            First Name
          </label>
          <div className="relative group">
            <input 
              id="firstName" 
              name="firstName" 
              type="text" 
              required 
              value={form.firstName} 
              onChange={handleChange} 
              className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
              placeholder="First Name" 
            />
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="lastName" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiUser className="w-4 h-4 mr-2 text-purple-500" />
            Last Name
          </label>
          <div className="relative group">
            <input 
              id="lastName" 
              name="lastName" 
              type="text" 
              required 
              value={form.lastName} 
              onChange={handleChange} 
              className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
              placeholder="Last Name" 
            />
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>
      </div>

      {/* Account Information - Two Columns */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="role" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiUserCheck className="w-4 h-4 mr-2 text-purple-500" />
            Role
          </label>
          <div className="relative group">
            <CustomDropdown
              value={form.role}
              onChange={handleRoleChange}
              options={roleOptions}
              placeholder="Select a role"
              icon={<FiUserCheck size={16} />}
              loading={false}
              error={false}
              loadingText=""
              errorText=""
              emptyText="No roles available"
              className="w-full"
            />
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="userName" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiUserCheck className="w-4 h-4 mr-2 text-purple-500" />
            User Name
          </label>
          <div className="relative group">
            <input 
              id="userName" 
              name="userName" 
              type="text" 
              required 
              value={form.userName} 
              onChange={handleChange} 
              className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
              placeholder="Username" 
            />
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>
      </div>

      {/* Email and Shop Name - Two Columns */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="email" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiMail className="w-4 h-4 mr-2 text-purple-500" />
            Email Address
          </label>
          <div className="relative group">
            <input 
              id="email" 
              name="email" 
              type="email" 
              required 
              value={form.email} 
              onChange={handleChange} 
              className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
              placeholder="you@example.com" 
            />
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="shopName" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiHome className="w-4 h-4 mr-2 text-purple-500" />
            Shop Name
          </label>
          <div className="relative group">
            {form.role === "manager" ? (
              // Show dropdown for Manager role
              <CustomDropdown
                value={form.shopName}
                onChange={handleShopNameChange}
                options={shopNameOptions}
                placeholder="Select a shop"
                icon={<FiHome size={16} />}
                loading={loadingShops}
                error={false}
                loadingText="Loading shops..."
                errorText="Error loading shops"
                emptyText="No shops available"
                className="w-full"
              />
            ) : (
              // Show text input for Shop Owner and other roles
              <input 
                id="shopName" 
                name="shopName" 
                type="text" 
                required 
                value={form.shopName} 
                onChange={handleChange} 
                className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
                placeholder={form.role === "shop_owner" ? "Enter your shop name" : "Enter shop name"} 
              />
            )}
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>
      </div>

      {/* Password Fields - Two Columns */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="password" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiLock className="w-4 h-4 mr-2 text-purple-500" />
            Password
          </label>
          <div className="relative group">
            <input 
              id="password" 
              name="password" 
              type={showPassword ? "text" : "password"} 
              required 
              value={form.password} 
              onChange={handleChange} 
              className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 pr-12 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
              placeholder="••••••••" 
            />
            <button
              type="button"
              onClick={togglePasswordVisibility}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-purple-500 transition-colors duration-200 p-1"
            >
              {showPassword ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-2">
          <label htmlFor="confirmPassword" className="text-sm font-semibold text-gray-700 flex items-center">
            <FiLock className="w-4 h-4 mr-2 text-purple-500" />
            Confirm
          </label>
          <div className="relative group">
            <input 
              id="confirmPassword" 
              name="confirmPassword" 
              type={showConfirmPassword ? "text" : "password"} 
              required 
              value={form.confirmPassword} 
              onChange={handleChange} 
              className="w-full bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-lg py-2.5 px-3 pr-12 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl" 
              placeholder="••••••••" 
            />
            <button
              type="button"
              onClick={toggleConfirmPasswordVisibility}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-purple-500 transition-colors duration-200 p-1"
            >
              {showConfirmPassword ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
          </div>
        </motion.div>
      </div>

      <motion.div variants={itemVariants}>
        <button 
          type="submit" 
          disabled={loading} 
          className="w-full group relative overflow-hidden flex items-center justify-center rounded-lg bg-gradient-to-r from-purple-600 via-purple-700 to-pink-600 py-3 px-6 text-sm font-semibold text-white hover:from-purple-700 hover:via-purple-800 hover:to-pink-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          <span className="relative">{loading ? "Creating Account..." : "Create Account"}</span>
          {!loading && <FiArrowRight className="relative ml-2 h-4 w-4 transform group-hover:translate-x-1 transition-transform" />}
        </button>
      </motion.div>
    </motion.form>
  ), [form, handleChange, handleRoleChange, handleShopNameChange, handleRegister, loading, loadingShops, roleOptions, shopNameOptions, showPassword, showConfirmPassword, togglePasswordVisibility, toggleConfirmPasswordVisibility]);

  const renderOtpVerification = useMemo(() => (
    <motion.form
      key="verification"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onSubmit={handleOtpVerification}
      className="space-y-4"
    >
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full mb-4">
          <FiMail className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Verify Your Email</h3>
        <p className="text-sm text-gray-600">We've sent a verification code to <strong className="text-gray-900">{form.email}</strong></p>
        <div className="inline-flex items-center px-3 py-2 bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg">
          <span className="text-xs text-purple-700 font-medium">Check your email for the verification code</span>
        </div>
      </div>
      
      <div className="space-y-2">
        <label htmlFor="otp" className="text-sm font-semibold text-gray-700 flex items-center justify-center">
          <FiMail className="w-4 h-4 mr-2 text-purple-500" />
          Verification Code
        </label>
        <div className="relative group">
          <input 
            id="otp" 
            type="text" 
            maxLength={6} 
            required 
            value={otp} 
            onChange={(e) => setOtp(e.target.value)} 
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
        <span className="relative">{loading ? "Verifying..." : "Verify Account"}</span>
        {!loading && <FiArrowRight className="relative ml-2 h-4 w-4 transform group-hover:translate-x-1 transition-transform" />}
      </button>
    </motion.form>
  ), [form.email, handleOtpVerification, loading, otp]);

  const renderSuccessStep = useMemo(() => (
    <motion.div
      key="success"
      variants={formVariants}
      initial="hidden"
      animate="visible"
      className="text-center space-y-4"
    >
      <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full mb-4">
        <FiMail className="w-8 h-8 text-white" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900">Account Created Successfully!</h3>
      <p className="text-sm text-gray-600">Your account has been verified and created. You can now sign in with your credentials.</p>
      
      <button 
        onClick={navigateToLogin} 
        className="w-full group relative overflow-hidden flex items-center justify-center rounded-lg bg-gradient-to-r from-purple-600 via-purple-700 to-pink-600 py-2.5 px-6 text-sm font-semibold text-white hover:from-purple-700 hover:via-purple-800 hover:to-pink-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <span className="relative">Sign In</span>
        <FiArrowRight className="relative ml-2 h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
      </button>
    </motion.div>
  ), [navigateToLogin]);

  return (
    <div className="h-screen w-full bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 font-sans text-gray-900 flex overflow-hidden relative">
      {/* Animated background elements */}
      <BackgroundElements />

      {/* Background Image Section (Left Side) */}
      <div className="hidden lg:block lg:w-1/2 bg-cover bg-center relative overflow-hidden">
        <Suspense fallback={<div className="absolute inset-0 bg-gradient-to-br from-purple-900/40 via-pink-900/30 to-blue-900/40"></div>}>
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
              onClick={navigateToHome}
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
              {stepContent[step].title}
            </motion.h1>
            <motion.p variants={itemVariants} className="text-sm text-gray-600">
              {stepContent[step].description}
            </motion.p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="bg-white/70 backdrop-blur-md rounded-xl p-6 shadow-2xl border border-white/20"
          >
            <AnimatePresence mode="wait">
              {step === "form" && renderRegistrationForm}
              {step === "verification" && renderOtpVerification}
              {step === "success" && renderSuccessStep}
            </AnimatePresence>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mt-4 flex items-center space-x-2 text-sm text-red-600 bg-red-50/80 backdrop-blur-sm p-3 rounded-lg border border-red-200/50"
                >
                  <FiAlertTriangle className="flex-shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}
              {success && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 flex items-center space-x-2 text-sm text-green-600 bg-green-50/80 backdrop-blur-sm p-3 rounded-lg border border-green-200/50"
                >
                  <span>{success}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div 
            initial={{opacity: 0}} 
            animate={{opacity: 1}} 
            transition={{delay: 0.5}} 
            className="mt-4 text-center"
          >
            <button onClick={navigateToLogin} className="text-sm font-medium text-purple-600 hover:text-purple-700 transition-colors hover:underline">
              Already have an account? <span className="font-semibold">Sign in</span>
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  );
});

Register.displayName = 'Register';

export default Register;
