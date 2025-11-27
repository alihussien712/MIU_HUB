import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMail, FiLock, FiUser, FiEye, FiEyeOff, FiArrowRight, FiAlertCircle, FiLoader } from 'react-icons/fi';
import client, { setAuthToken } from '../api/api';
import Threads from '../components/Threads';
import { useFeedback } from '../hooks/useFeedback.jsx';

// Animated Input Component
const AnimatedInput = ({ icon: Icon, type, placeholder, value, onChange, required, ...props }) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <motion.div className="relative mb-6" whileHover={{ scale: 1.005 }}>
      <div className={`flex items-center bg-white/90 border ${
        isFocused ? 'border-red-300' : 'border-gray-200'
      } rounded-xl overflow-hidden`}>
        <div className="pl-4 text-red-400">
          <Icon className="w-5 h-5" />
        </div>
        <input
          type={type === 'password' && showPassword ? 'text' : type}
          value={value}
          onChange={onChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="w-full bg-transparent py-4 px-3 text-gray-800 placeholder-gray-400 focus:outline-none"
          placeholder={placeholder}
          required={required}
          {...props}
        />
        {type === 'password' && (
          <button
            type="button"
            className="px-4 text-gray-400 hover:text-red-500"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <FiEyeOff className="w-5 h-5" /> : <FiEye className="w-5 h-5" />}
          </button>
        )}
      </div>
    </motion.div>
  );
};

// Action Button Component
const ActionButton = ({ children, loading, ...props }) => (
  <motion.button
    className={`w-full py-4 px-6 rounded-xl font-semibold text-white ${
      loading ? 'bg-red-500' : 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700'
    } shadow-lg transition-all duration-300`}
    whileHover={!loading ? { scale: 1.02 } : {}}
    whileTap={!loading ? { scale: 0.98 } : {}}
    disabled={loading}
    {...props}
  >
    <span className="flex items-center justify-center">
      {loading ? (
        <>
          <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Processing...
        </>
      ) : (
        <>
          {children}
          <FiArrowRight className="ml-2" />
        </>
      )}
    </span>
  </motion.button>
);

// Main Login Component
export default function Login({ onLogin }) {
  const [form, setForm] = useState({
    email: '',
    password: '',
    displayName: '',
    confirmPassword: '',
  });
  const [isLogin, setIsLogin] = useState(true);
  const [error, setError] = useState('');
  const { isLoading, withFeedback } = useFeedback();

  useEffect(() => {
    setForm({ email: '', password: '', displayName: '', confirmPassword: '' });
    setError('');
  }, [isLogin]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    
    const authOperation = async () => {
      let res;
      if (isLogin) {
        res = await client.post('/auth/login', {
          email: form.email.trim(),
          password: form.password,
        });
      } else {
        if (form.password !== form.confirmPassword) {
          throw new Error('Passwords do not match');
        }
        res = await client.post('/auth/register', {
          email: form.email.trim(),
          password: form.password,
          displayName: form.displayName.trim(),
        });
      }

      const { user, token } = res.data;
      if (!token || typeof token !== 'string' || token === 'undefined' || token === 'null') {
        throw new Error('Authentication failed: Invalid token received from server');
      }

      const tokenParts = token.split('.');
      if (tokenParts.length !== 3) {
        throw new Error('Authentication failed: Invalid token format');
      }

      localStorage.setItem('miu_user', JSON.stringify(user));
      localStorage.setItem('miu_token', token);
      setAuthToken(token);
      onLogin(user, token);
      return { user, token };
    };

    await withFeedback(
      authOperation(),
      {
        loading: isLogin ? 'Signing in...' : 'Creating your account...',
        success: isLogin ? 'Welcome back! Redirecting...' : 'Account created successfully!',
        error: (err) => {
          const errorMessage = err?.response?.data?.error || err.message || 'An error occurred during authentication';
          setError(errorMessage);
          return errorMessage;
        }
      }
    ).catch(() => {}); // Error is already handled by withFeedback
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 overflow-hidden relative">
      {/* Animated Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <Threads amplitude={3} distance={0.5} />
      </div>

      {/* Login Card */}
      <motion.div
        className="relative bg-white/80 backdrop-blur-lg rounded-2xl shadow-2xl border border-white/30 z-10 w-full max-w-lg"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 100, damping: 20 }}
      >
        <div className="p-8">
          {/* Logo & Title */}
          <div className="text-center mb-8">
            <motion.div
              className="w-52 h-52 mx-auto mb-6 rounded-full bg-white flex items-center justify-center shadow-xl border-3 border-white/40 p-2"
              whileHover={{ 
                scale: 1.05,
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)'
              }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                <img 
                  src="/miu.hub.png" 
                  alt="MIU Logo" 
                  className="w-5/6 h-5/6 object-contain" 
                />
              </div>
            </motion.div>
            <p className="text-gray-700 text-lg font-medium">
              {isLogin ? 'Welcome back! Please sign in' : 'Create your account'}
            </p>
          </div>

          {/* Enhanced Tab Navigation with Sliding Underline */}
          <div className="relative mb-8">
            <div className="flex border-b border-gray-200">
              <button
                onClick={() => { setIsLogin(true); setError(''); }}
                className={`relative px-4 py-3 text-sm font-medium transition-all duration-300 ${
                  isLogin ? 'text-red-600 font-semibold' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Sign In
                {isLogin && (
                  <motion.span
                    className="absolute bottom-0 left-0 w-full h-0.5 bg-red-600 rounded-t"
                    layoutId="tabUnderline"
                    initial={false}
                    transition={{
                      type: 'spring',
                      bounce: 0.2,
                      duration: 0.3
                    }}
                  />
                )}
              </button>
              <button
                onClick={() => { setIsLogin(false); setError(''); }}
                className={`relative px-4 py-3 text-sm font-medium transition-all duration-300 ${
                  !isLogin ? 'text-red-600 font-semibold' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Sign Up
                {!isLogin && (
                  <motion.span
                    className="absolute bottom-0 left-0 w-full h-0.5 bg-red-600 rounded-t"
                    layoutId="tabUnderline"
                    initial={false}
                    transition={{
                      type: 'spring',
                      bounce: 0.2,
                      duration: 0.3
                    }}
                  />
                )}
              </button>
            </div>
          </div>

          {/* Error Message */}
          <AnimatePresence>
            {error && (
              <motion.div
                className="mb-6 p-4 bg-red-100 border-l-4 border-red-500 text-red-700"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="flex items-center">
                  <FiAlertCircle className="mr-2" /> {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form */}
          <form onSubmit={submit} className="space-y-4">
            {!isLogin && (
              <AnimatedInput
                id="displayName"
                name="displayName"
                icon={FiUser}
                type="text"
                placeholder="Full Name"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                required={!isLogin}
              />
            )}

            <AnimatedInput
              id="email"
              name="email"
              autoComplete="email"
              icon={FiMail}
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />

            <AnimatedInput
              id="password"
              name="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              icon={FiLock}
              type="password"
              placeholder="Password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />

            {!isLogin && (
              <AnimatedInput
                id="confirmPassword"
                name="confirmPassword"
                autoComplete="new-password"
                icon={FiLock}
                type="password"
                placeholder="Confirm Password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                required={!isLogin}
              />
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className={`w-full py-4 px-6 rounded-xl font-semibold text-white ${
                  isLoading 
                    ? 'bg-red-500 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700'
                } shadow-lg transition-all duration-300 flex items-center justify-center`}
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <FiLoader className="animate-spin mr-2" />
                    <span>{isLogin ? 'Signing In...' : 'Creating Account...'}</span>
                  </div>
                ) : isLogin ? (
                  <div className="flex items-center">
                    <span>Sign In</span>
                    <FiArrowRight className="ml-2" />
                  </div>
                ) : (
                  'Create Account'
                )}
              </button>
            </div>
          </form>

          {/* Toggle Link */}
          <div className="mt-6 text-center text-sm text-gray-600">
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="mt-4 text-sm text-red-500 hover:text-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={isLoading}
            >
              {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>
      </motion.div>

      {/* Footer */}
      <motion.div
        className="mt-6 text-center z-10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <p className="text-xs text-gray-500">
          {new Date().getFullYear()} MIU HUB. All rights reserved.
        </p>
      </motion.div>
    </div>
  );
}