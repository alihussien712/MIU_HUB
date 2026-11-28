import React from 'react';
import { FiX } from 'react-icons/fi';

const ImageModal = ({ selectedImage, setSelectedImage }) => {
  if (!selectedImage) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && setSelectedImage(null)}
    >
      <button 
        onClick={() => setSelectedImage(null)}
        className="absolute top-4 right-4 text-white hover:text-gray-300 p-2"
        aria-label="Close image modal"
        title="Close image modal"
      >
        <FiX size={24} />
      </button>
	      <div className="max-w-4xl w-full max-h-[80vh] overflow-hidden">
	        <img 
	          src={selectedImage.imageUrl} 
	          alt="Full size"
	          loading="lazy"
	          className="w-full h-auto max-h-[70vh] object-contain"
	        />
        {selectedImage.description && (
          <div className="mt-4 p-4 bg-white/10 backdrop-blur-sm rounded-lg text-white">
            <p>{selectedImage.description}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageModal;
