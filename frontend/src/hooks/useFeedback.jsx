import { useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';

export const useFeedback = () => {
  const [isLoading, setIsLoading] = useState(false);

  const withFeedback = useCallback(async (promise, { 
    loading = 'Processing...', 
    success = 'Operation completed successfully!',
    error = 'Something went wrong!',
    successCallback = null,
    errorCallback = null,
  } = {}) => {
    setIsLoading(true);
    let toastId;
    
    try {
      if (loading) {
        toastId = toast.loading(loading, {
          style: {
            background: '#0D0D0D',
            color: '#FFFFFF',
            minWidth: '250px',
          },
        });
      }

      const result = await promise;
      
      if (loading) {
        toast.dismiss(toastId);
      }
      
      if (success) {
        const isRedirecting = typeof success === 'string' && (success.includes('Redirecting') || success.includes('redirecting'));
        
        toast.success(success, {
          duration: isRedirecting ? 1000 : 3000, // Shorter duration for redirect messages
          style: {
            background: '#E50914',
            color: '#FFFFFF',
            fontWeight: 600,
          },
        });
      }
      
      if (successCallback) successCallback(result);
      return result;
    } catch (err) {
      console.error('Operation failed:', err);
      
      if (loading) {
        toast.dismiss(toastId);
      }
      
      // `error` may be a static message or a callback that derives a message
      // from the failed request. Passing the callback itself to react-hot-toast
      // makes React try to render a function and triggers a runtime warning.
      const errorMessage = typeof error === 'function'
        ? error(err)
        : error || (err.response?.data?.message || 'An error occurred');
      
      toast.error(typeof errorMessage === 'string' ? errorMessage : 'An error occurred', {
        style: {
          background: '#0D0D0D',
          color: '#FFFFFF',
        },
      });
      
      if (errorCallback) errorCallback(err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { isLoading, withFeedback };
};

export const useLoadingButton = (initialState = false) => {
  const [isLoading, setIsLoading] = useState(initialState);
  
  const startLoading = useCallback(() => setIsLoading(true), []);
  const stopLoading = useCallback(() => setIsLoading(false), []);
  const withLoading = useCallback(async (promise) => {
    startLoading();
    try {
      return await promise;
    } finally {
      stopLoading();
    }
  }, [startLoading, stopLoading]);

  return {
    isLoading,
    startLoading,
    stopLoading,
    withLoading,
    buttonProps: {
      disabled: isLoading,
      className: `transition-opacity duration-200 ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`,
    },
    buttonContent: (content, loadingContent = 'Loading...') => 
      isLoading ? (
        <div className="flex items-center justify-center space-x-2">
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          <span>{loadingContent}</span>
        </div>
      ) : content,
  };
};
