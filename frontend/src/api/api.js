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
  
  localStorage.setItem('miu_token', token);
  client.defaults.headers.common.Authorization = `Bearer ${token}`;
}

export function clearAuth() {
  localStorage.removeItem('miu_token');
  localStorage.removeItem('miu_user');
  delete client.defaults.headers.common.Authorization;
	}

// Token refresh utility
export async function refreshAccessToken() {
  const refreshToken = localStorage.getItem('miu_refresh_token');
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  try {
    const response = await client.post('/auth/refresh', { refreshToken });
    const { accessToken } = response.data;
    
    // Update the stored access token
    setAuthToken(accessToken);
    return accessToken;
  } catch (error) {
    console.error('Token refresh failed:', error);
    // Clear auth data on refresh failure
    clearAuth();
    throw error;
  }
}

// Check if token is expired
export function isTokenExpired(token) {
  if (!token) return true;
  
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    
    const payload = JSON.parse(atob(parts[1].replace(/[-_]/g, (match) => 
      match === '-' ? '+' : '/'
    )));
    
    const currentTime = Math.floor(Date.now() / 1000);
    return payload.exp < currentTime;
  } catch (error) {
    console.error('Error checking token expiration:', error);
    return true;
  }
}

// Get valid token (refresh if needed)
export async function getValidToken() {
  let token = getAuthToken();
  
  if (!token || isTokenExpired(token)) {
    try {
      token = await refreshAccessToken();
    } catch (error) {
      console.error('Failed to refresh token:', error);
      return null;
    }
  }
  
  return token;
}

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
