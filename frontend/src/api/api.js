import axios from 'axios';

// -----------------------------------------------------------------------------
// Backend API URL (adjustable for production / development)
// -----------------------------------------------------------------------------
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// -----------------------------------------------------------------------------
// Axios client instance
// -----------------------------------------------------------------------------
const client = axios.create({
  baseURL: API_URL,
  withCredentials: false,
  // ❌ Removed hard-coded Content-Type to allow FormData / multipart uploads
  // headers: { 'Content-Type': 'application/json' },
});

// -----------------------------------------------------------------------------
// Attach JWT + email headers automatically on every request
// -----------------------------------------------------------------------------
client.interceptors.request.use((config) => {
  const token = getAuthToken();

  if (token && token !== 'undefined' && token !== 'null') {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    // Prevent sending invalid token strings
    localStorage.removeItem('miu_token');
  }

  // Also send the current user email for backend identification
  try {
    const userStr = localStorage.getItem('miu_user');
    if (userStr && userStr !== 'undefined' && userStr !== 'null') {
      const user = JSON.parse(userStr);
      if (user && user.email) {
        config.headers['X-User-Email'] = user.email;
      }
    }
  } catch (e) {
    console.warn('⚠️ Could not parse miu_user for headers:', e);
  }

  return config;
});

// -----------------------------------------------------------------------------
// Token Management Utilities
// -----------------------------------------------------------------------------
export function loadLocalToken() {
  const t = localStorage.getItem('miu_token');
  if (t && t !== 'undefined' && t !== 'null') {
    setAuthToken(t);
  } else {
    localStorage.removeItem('miu_token');
  }
}

export function getAuthToken() {
  const token = localStorage.getItem('miu_token');
  const valid =
    token && token !== 'undefined' && token !== 'null' && token.length > 10;

  console.log(
    'getAuthToken called, returning:',
    valid ? token.substring(0, 20) + '...' : 'null'
  );

  return valid ? token : null;
}

// In your api.js file, update the setAuthToken function:
export function setAuthToken(token) {
  if (!token || token === 'undefined' || token === 'null') {
    console.warn('⚠️ Attempted to store invalid token, clearing...');
    localStorage.removeItem('miu_token');
    delete client.defaults.headers.common.Authorization;
    return;
  }
  
  // Set in localStorage
  localStorage.setItem('miu_token', token);
  
  // Also set in axios headers for immediate use
  client.defaults.headers.common.Authorization = `Bearer ${token}`;
  
  console.log('✅ Auth token set successfully');
}

// Add this new function to clear auth completely
export function clearAuth() {
  localStorage.removeItem('miu_token');
  localStorage.removeItem('miu_user');
  delete client.defaults.headers.common.Authorization;
  console.log('🔑 Auth cleared');
}

// Update the request interceptor to be more robust
client.interceptors.request.use((config) => {
  const token = getAuthToken();
  
  // Only add Authorization header if we have a valid token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    // Ensure no invalid token is sent
    delete config.headers.Authorization;
  }

  // Existing user email logic
  try {
    const userStr = localStorage.getItem('miu_user');
    if (userStr && userStr !== 'undefined' && userStr !== 'null') {
      const user = JSON.parse(userStr);
      if (user?.email) {
        config.headers['X-User-Email'] = user.email;
      }
    }
  } catch (e) {
    console.warn('⚠️ Could not parse miu_user for headers:', e);
  }

  return config;
}, (error) => {
  return Promise.reject(error);
});

// Add response interceptor to handle 401 Unauthorized
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn('🛑 401 Unauthorized - Clearing auth data');
      clearAuth();
      // You might want to redirect to login here or handle the 401
    }
    return Promise.reject(error);
  }
);

// -----------------------------------------------------------------------------
// Export axios instance
// -----------------------------------------------------------------------------
export default client;
