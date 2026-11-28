import { Toaster as HotToaster, toast } from 'react-hot-toast';

// Base styles for all toasts
const baseStyles = {
  padding: '12px 20px',
  borderRadius: '8px',
  fontSize: '14px',
  fontWeight: 500,
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
};

// Base icon theme
const baseIconTheme = {
  primary: 'white',
};

// Toast configuration
const toastConfig = {
  // Success toast
  success: {
    style: {
      ...baseStyles,
      background: '#6C63FF',
      color: 'white',
    },
    iconTheme: {
      ...baseIconTheme,
      secondary: '#6C63FF',
    },
    duration: 3000,
  },
  // Error toast
  error: {
    style: {
      ...baseStyles,
      background: '#FF4D4F',
      color: 'white',
    },
    iconTheme: {
      ...baseIconTheme,
      secondary: '#FF4D4F',
    },
    duration: 5000,
  },
  // Loading toast
  loading: {
    style: {
      ...baseStyles,
      background: '#6C63FF',
      color: 'white',
    },
    iconTheme: {
      ...baseIconTheme,
      secondary: 'transparent',
    },
  },
};

// Toast Component
const Toast = () => (
  <HotToaster
    position="top-center"
    toastOptions={{
      ...toastConfig,
      // Default style for all toasts
      style: baseStyles,
    }}
  />
);

// Custom hook for toast notifications
export const useToast = () => {
  // Show success toast
  const showSuccess = (message) => {
    return toast.success(message, toastConfig.success);
  };

  // Show error toast
  const showError = (message = 'An error occurred') => {
    return toast.error(message, toastConfig.error);
  };

  // Show loading toast
  const showLoading = (message = 'Loading...') => {
    return toast.loading(message, {
      ...toastConfig.loading,
      duration: Infinity, // Loading toasts need to be manually dismissed
    });
  };

  // Update existing toast
  const updateToast = (toastId, type, message) => {
    if (type === 'success') {
      toast.success(message, {
        ...toastConfig.success,
        id: toastId,
      });
    } else if (type === 'error') {
      toast.error(message, {
        ...toastConfig.error,
        id: toastId,
      });
    }
  };

  // Dismiss toast by ID
  const dismissToast = (toastId) => {
    toast.dismiss(toastId);
  };

  // Handle API calls with loading and success/error states
  const handleApiCall = async ({
    apiCall,
    successMessage = 'Operation completed successfully!',
    errorMessage = 'An error occurred. Please try again.',
    loadingMessage = 'Processing...',
    onSuccess,
    onError,
  }) => {
    const toastId = showLoading(loadingMessage);
    
    try {
      const response = await apiCall();
      updateToast(toastId, 'success', successMessage);
      if (onSuccess) onSuccess(response);
      return response;
    } catch (error) {
      const message = error.response?.data?.message || errorMessage;
      updateToast(toastId, 'error', message);
      if (onError) onError(error);
      throw error;
    }
  };

  return {
    showSuccess,
    showError,
    showLoading,
    updateToast,
    dismissToast,
    handleApiCall,
  };
};

export default Toast;
