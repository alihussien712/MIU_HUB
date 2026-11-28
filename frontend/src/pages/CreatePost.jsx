import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiImage, FiMapPin, FiTag, FiX, FiPlus, FiCheck, FiLoader, FiSearch, FiEye } from 'react-icons/fi';
import axios from '../api/api';

/**
 * Create Post Component
 * 
 * Provides a form for users to create new posts with title, description,
 * category, location, and optional images. Features form validation,
 * image preview, loading states, and success feedback.
 * 
 * @param {Object} props - Component props
 * @param {Function} props.onCreated - Callback function triggered after successful post creation
 * @returns {JSX.Element} Create post form component
 */
export default function CreatePost({ onCreated }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'lost_found',
    location: '',
    lostFoundType: 'lost', // New field for Lost & Found detection
  });
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  // Category options with icons and colors
  const categories = [
    { value: 'lost_found', label: 'Lost & Found', icon: FiTag, color: 'from-amber-500 to-orange-600' },
    { value: 'exchange', label: 'Exchange', icon: FiTag, color: 'from-blue-500 to-cyan-600' },
    { value: 'announcement', label: 'Announcement', icon: FiTag, color: 'from-purple-500 to-pink-600' },
    { value: 'help', label: 'Help Request', icon: FiTag, color: 'from-green-500 to-emerald-600' }
  ];

  // Drag and drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFiles = (files) => {
    const validFiles = Array.from(files).filter(file => 
      file.type.startsWith('image/') && file.size < 10 * 1024 * 1024 // 10MB limit
    );
    setImages(prev => [...prev, ...validFiles].slice(0, 6)); // Max 6 images
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  /**
   * Form submission handler
   * 
   * Handles the creation of a new post by submitting form data and images
   * to the backend API. Manages loading states, error handling, and form reset.
   * 
   * @param {React.FormEvent} e - Form submission event
   * @returns {Promise<void>} Promise that resolves when submission is complete
   */
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('location', form.location);
      
      // Add lost_found_type if it's a lost & found post
      if (form.category === 'lost_found') {
        fd.append('lost_found_type', form.lostFoundType);
      }

      for (let i = 0; i < images.length; i++) {
        fd.append('images[]', images[i]);
      }

      // 🔧 Fix: do NOT set Content-Type manually;
      // axios + browser will handle multipart boundaries correctly.
      await axios.post('/posts', fd);

      // Reset form on success
      setSuccess(true);
      setForm({
        title: '',
        description: '',
        category: 'lost_found',
        location: '',
        lostFoundType: 'lost', // Reset to default
      });
      setImages([]);

      // Hide success message and refresh parent if needed
      setTimeout(() => {
        setSuccess(false);
        if (onCreated) onCreated();
      }, 1200);
    } catch (err) {
      console.error('Error creating post:', err);
      alert(err?.response?.data?.error || 'Error creating post');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 lg:px-0 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative overflow-hidden rounded-3xl border border-gray-200/60 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.08)]"
      >
        {/* Gradient accent border */}
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-primary-red via-rose-400 to-amber-400 rounded-l-3xl" />
        
        {/* Gradient overlay */}
        <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-white/40 via-transparent to-white/20 opacity-40" />
        
        <div className="relative px-6 py-8 sm:px-8 sm:py-10">
          {/* Header */}
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <h2 className="text-3xl sm:text-4xl font-bold bg-gradient-to-br from-primary-red via-rose-500 to-amber-400 bg-clip-text text-transparent">
              Create New Post
            </h2>
            <p className="mt-2 text-gray-600">Share your thoughts, items, or requests with the community</p>
          </motion.div>

          {/* Success Message */}
          <AnimatePresence>
            {success && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                className="mb-6"
              >
                <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200 rounded-2xl p-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-emerald-500 to-green-600 rounded-full flex items-center justify-center">
                    <FiCheck className="text-white text-lg" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-emerald-900">Post Created Successfully!</h3>
                    <p className="text-emerald-700 text-sm">Your post has been shared with the community.</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={submit} className="space-y-8">
            {/* Category Selection */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <label className="block text-sm font-semibold text-gray-900 mb-3">
                <FiTag className="inline mr-2 text-primary-red" />
                Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {categories.map((cat, index) => {
                  const Icon = cat.icon;
                  return (
                    <motion.button
                      key={cat.value}
                      type="button"
                      onClick={() => setForm({ ...form, category: cat.value })}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className={`relative overflow-hidden rounded-xl border-2 transition-all duration-300 ${
                        form.category === cat.value
                          ? 'border-primary-red bg-gradient-to-br ' + cat.color + ' text-white shadow-lg'
                          : 'border-gray-200 bg-white hover:border-gray-300 text-gray-700'
                      }`}
                    >
                      <div className="relative z-10 p-3 text-center">
                        <Icon className="mx-auto mb-1 text-lg" />
                        <span className="text-xs font-medium">{cat.label}</span>
                      </div>
                      {form.category === cat.value && (
                        <motion.div
                          layoutId="categoryHighlight"
                          className="absolute inset-0 bg-gradient-to-br from-primary-red/20 to-white/20"
                          initial={false}
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            {/* Lost & Found Type Selection - Only show when lost_found category is selected */}
            {form.category === 'lost_found' && (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 }}
              >
                <label className="block text-sm font-semibold text-gray-900 mb-3">
                  <FiSearch className="inline mr-2 text-primary-red" />
                  Post Type
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <motion.button
                    type="button"
                    onClick={() => setForm({ ...form, lostFoundType: 'lost' })}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`relative overflow-hidden rounded-xl border-2 transition-all duration-300 ${
                      form.lostFoundType === 'lost'
                        ? 'border-red-500 bg-gradient-to-br from-red-50 to-rose-50 text-red-700 shadow-lg'
                        : 'border-gray-200 bg-white hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    <div className="relative z-10 p-4 text-center">
                      <FiSearch className="mx-auto mb-2 text-xl" />
                      <span className="text-sm font-semibold">I Lost Something</span>
                      <p className="text-xs mt-1 opacity-80">Report a lost item</p>
                    </div>
                    {form.lostFoundType === 'lost' && (
                      <motion.div
                        layoutId="lostFoundHighlight"
                        className="absolute inset-0 bg-gradient-to-br from-red-500/10 to-transparent"
                        initial={false}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={() => setForm({ ...form, lostFoundType: 'found' })}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`relative overflow-hidden rounded-xl border-2 transition-all duration-300 ${
                      form.lostFoundType === 'found'
                        ? 'border-green-500 bg-gradient-to-br from-green-50 to-emerald-50 text-green-700 shadow-lg'
                        : 'border-gray-200 bg-white hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    <div className="relative z-10 p-4 text-center">
                      <FiEye className="mx-auto mb-2 text-xl" />
                      <span className="text-sm font-semibold">I Found Something</span>
                      <p className="text-xs mt-1 opacity-80">Report a found item</p>
                    </div>
                    {form.lostFoundType === 'found' && (
                      <motion.div
                        layoutId="lostFoundHighlight"
                        className="absolute inset-0 bg-gradient-to-br from-green-500/10 to-transparent"
                        initial={false}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                  </motion.button>
                </div>
              </motion.div>
            )}

        {/* Title */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <label htmlFor="post-title" className="block text-sm font-semibold text-gray-900 mb-3">
                Title
              </label>
              <div className="relative">
                <input
                  id="post-title"
                  name="title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  onFocus={() => setFocusedField('title')}
                  onBlur={() => setFocusedField(null)}
                  required
                  placeholder="Give your post a catchy title..."
                  className={`w-full px-4 py-3 rounded-xl border-2 transition-all duration-300 ${
                    focusedField === 'title' 
                      ? 'border-primary-red bg-gradient-to-r from-primary-red/5 to-rose-50 shadow-lg' 
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                />
                {form.title && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-primary-red"
                  >
                    <FiCheck size={20} />
                  </motion.div>
                )}
              </div>
            </motion.div>

            {/* Description */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
            >
              <label htmlFor="post-description" className="block text-sm font-semibold text-gray-900 mb-3">
                Description
              </label>
              <div className="relative">
                <textarea
                  id="post-description"
                  name="description"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  onFocus={() => setFocusedField('description')}
                  onBlur={() => setFocusedField(null)}
                  rows="5"
                  required
                  placeholder="Describe what you're sharing in detail..."
                  className={`w-full px-4 py-3 rounded-xl border-2 transition-all duration-300 resize-none ${
                    focusedField === 'description' 
                      ? 'border-primary-red bg-gradient-to-r from-primary-red/5 to-rose-50 shadow-lg' 
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                />
                <div className="absolute bottom-3 right-3 text-xs text-gray-400">
                  {form.description.length} characters
                </div>
              </div>
            </motion.div>

            {/* Location */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 }}
            >
              <label htmlFor="post-location" className="block text-sm font-semibold text-gray-900 mb-3">
                <FiMapPin className="inline mr-2 text-primary-red" />
                Location
              </label>
              <div className="relative">
                <input
                  id="post-location"
                  name="location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  onFocus={() => setFocusedField('location')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Where is this relevant? (optional)"
                  className={`w-full px-4 py-3 rounded-xl border-2 transition-all duration-300 ${
                    focusedField === 'location' 
                      ? 'border-primary-red bg-gradient-to-r from-primary-red/5 to-rose-50 shadow-lg' 
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                />
              </div>
            </motion.div>

        {/* Images */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6 }}
            >
              <label className="block text-sm font-semibold text-gray-900 mb-3">
                <FiImage className="inline mr-2 text-primary-red" />
                Images
                <span className="text-gray-400 font-normal ml-2">(optional, max 6)</span>
              </label>
              
              {/* Drag and Drop Area */}
              <div
                className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-300 ${
                  dragActive 
                    ? 'border-primary-red bg-gradient-to-br from-primary-red/5 to-rose-50' 
                    : 'border-gray-300 bg-gray-50 hover:border-gray-400'
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <input
                  id="post-images"
                  name="images"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => handleFiles(e.target.files)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                
                <motion.div
                  animate={{ scale: dragActive ? 1.1 : 1 }}
                  className="pointer-events-none"
                >
                  <FiImage className="mx-auto text-4xl text-gray-400 mb-4" />
                  <p className="text-gray-600 font-medium mb-2">
                    {dragActive ? 'Drop images here' : 'Drag & drop images here'}
                  </p>
                  <p className="text-gray-400 text-sm">or click to browse</p>
                  <p className="text-gray-400 text-xs mt-2">PNG, JPG, GIF up to 10MB each</p>
                </motion.div>
              </div>

              {/* Image Preview */}
              {images.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    {images.map((img, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="relative group"
                      >
                        <img
                          src={URL.createObjectURL(img)}
                          alt={`Preview ${idx + 1}`}
                          className="w-full h-24 object-cover rounded-xl shadow-md"
                        />
                        <motion.button
                          type="button"
                          onClick={() => removeImage(idx)}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <FiX size={14} />
                        </motion.button>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}
            </motion.div>

            {/* Submit Button */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="flex justify-end pt-4"
            >
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: loading ? 1 : 1.02 }}
                whileTap={{ scale: loading ? 1 : 0.98 }}
                className={`relative overflow-hidden px-8 py-4 rounded-2xl font-semibold text-white transition-all duration-300 ${
                  loading 
                    ? 'bg-gray-400 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-primary-red via-rose-500 to-amber-400 hover:shadow-xl hover:shadow-primary-red/25'
                }`}
              >
                <span className="relative z-10 flex items-center gap-2">
                  {loading ? (
                    <>
                      <FiLoader className="animate-spin" size={20} />
                      Creating...
                    </>
                  ) : (
                    <>
                      <FiPlus size={20} />
                      Create Post
                    </>
                  )}
                </span>
                {!loading && (
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent"
                    initial={{ x: '-100%' }}
                    whileHover={{ x: '100%' }}
                    transition={{ duration: 0.6 }}
                  />
                )}
              </motion.button>
            </motion.div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
