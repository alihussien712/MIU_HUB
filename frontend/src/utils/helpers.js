/**
 * Constructs a full URL for an image path
 * @param {string} imagePath - Relative or absolute image path
 * @returns {string} Full URL to the image
 */
const getFullImageUrl = (imagePath) => {
  if (!imagePath) return '';
  
  // If it's already a full URL or a data URL, return as is
  if (imagePath.startsWith('http') || imagePath.startsWith('blob:') || imagePath.startsWith('data:')) {
    return imagePath;
  }
  
  // Remove any leading slashes to prevent double slashes
  const cleanPath = imagePath.replace(/^\/+/, '');
  
  // Get the base URL from environment variable or use default
  const baseUrl = import.meta.env.VITE_API_URL 
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
    : 'http://localhost:8000';
  
  return `${baseUrl}/${cleanPath}`;
};

export { getFullImageUrl };
