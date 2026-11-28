import React, { useState, useEffect } from "react";
import { Clock, Search, Eye } from "lucide-react";
import { motion } from "framer-motion";
import { showSuccess, showError, showLoading } from '../utils/toast';
import { PostSkeleton } from './Skeleton';

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const FILES_URL = import.meta.env.VITE_FILES_URL || "http://localhost:8000"; // ✅ new base for images

// Helper to build full image URLs
function fullUrl(path) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return FILES_URL + path; // ✅ ensures /uploads/... comes from correct place
}

export default function PostCard({ post, onView, index = 0, onDelete, onUpdate, isLoading = false }) {
  // Show skeleton if loading
  if (isLoading) {
    return <PostSkeleton />;
  }
  
  if (!post) {
    return null; // or return <PostSkeleton /> if you want to show skeleton when no post
  }
  const categoryColors = {
    lost_found: "bg-red-100 text-red-800",
    exchange: "bg-green-100 text-green-800",
    announcement: "bg-blue-100 text-blue-800",
    help: "bg-yellow-100 text-yellow-800",
  };

  // Lost & Found type specific colors and icons
  const getLostFoundTypeDisplay = (post) => {
    if (post.category !== 'lost_found' || !post.lost_found_type) return null;
    
    return post.lost_found_type === 'lost' 
      ? { color: 'bg-red-500 text-white', icon: Search, label: 'LOST' }
      : { color: 'bg-green-500 text-white', icon: Eye, label: 'FOUND' };
  };

  const images = Array.isArray(post.images)
    ? post.images
    : JSON.parse(post.images || "[]");

  const [timeAgo, setTimeAgo] = useState("");
  const [isLiked, setIsLiked] = useState(post.is_liked || false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const updateTimeAgo = () => {
      const now = new Date();
      const postDate = new Date(post.created_at * 1000);
      
      // Format the date in Egypt timezone
      const options = { timeZone: 'Africa/Cairo' };
      
      // Calculate time difference in seconds
      const seconds = Math.floor((now - postDate) / 1000);
      
      if (seconds < 60) {
        setTimeAgo("Just now");
        return;
      }
      
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) {
        setTimeAgo(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`);
        return;
      }
      
      const hours = Math.floor(minutes / 60);
      if (hours < 24) {
        setTimeAgo(`${hours} ${hours === 1 ? 'hour' : 'hours'} ago`);
        return;
      }
      
      const days = Math.floor(hours / 24);
      if (days < 30) {
        setTimeAgo(`${days} ${days === 1 ? 'day' : 'days'} ago`);
        return;
      }
      
      // If older than a month, show the date in Egypt timezone
      setTimeAgo(postDate.toLocaleDateString('en-US', { 
        ...options, 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      }));
    };
    
    updateTimeAgo();
    const interval = setInterval(updateTimeAgo, 60000); // Update every minute
    
    return () => clearInterval(interval);
  }, [post.created_at]);

  const handleLike = async () => {
    try {
      // Optimistic UI update
      const wasLiked = isLiked;
      setIsLiked(!wasLiked);
      
      const loadingToast = showLoading(wasLiked ? 'Unliking post...' : 'Liking post...');
      
      // Call API to like/unlike
      // const response = await api.post(`/posts/${post.id}/like`);
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Update UI based on response
      // setIsLiked(response.data.is_liked);
      
      showSuccess(wasLiked ? 'Post unliked' : 'Post liked!', { id: loadingToast });
    } catch (error) {
      // Revert optimistic update on error
      setIsLiked(!isLiked);
      showError(error.response?.data?.message || 'Failed to update like status');
    }
  };

  const handleBookmark = async () => {
    try {
      const wasBookmarked = isBookmarked;
      setIsBookmarked(!wasBookmarked);
      
      const loadingToast = showLoading(wasBookmarked ? 'Removing bookmark...' : 'Saving post...');
      
      // Call API to bookmark/unbookmark
      // const response = await api.post(`/posts/${post.id}/bookmark`);
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 600));
      
      // Update UI based on response
      // setIsBookmarked(response.data.is_bookmarked);
      
      showSuccess(wasBookmarked ? 'Bookmark removed' : 'Post saved!', { id: loadingToast });
    } catch (error) {
      // Revert optimistic update on error
      setIsBookmarked(!isBookmarked);
      showError('Failed to update bookmark status');
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this post?')) {
      try {
        setIsDeleting(true);
        const loadingToast = showLoading('Deleting post...');
        
        // Call API to delete
        // await api.delete(`/posts/${post.id}`);
        
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        if (onDelete) {
          onDelete(post.id);
        }
        
        showSuccess('Post deleted successfully', { id: loadingToast });
      } catch (error) {
        setIsDeleting(false);
        showError(error.response?.data?.message || 'Failed to delete post');
      }
    }
  };

  const handleEdit = () => {
    if (onUpdate) {
      onUpdate(post);
    }
  };

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 15 },
        visible: { opacity: 1, y: 0 }
      }}
      initial="hidden"
      animate="visible"
      transition={{ delay: index * 0.07 }}
      className="bg-white/90 backdrop-blur-sm rounded-2xl overflow-hidden border border-white/20 shadow-md hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 cursor-pointer"
      onClick={() => onView && onView(post)}
    >
      <div className="p-6">
      {/* Category + Status + Lost/Found Type */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-1 rounded text-xs font-semibold ${
              categoryColors[post.category] || "bg-gray-100 text-gray-800"
            }`}
          >
            {post.category?.replace("_", " ").toUpperCase() || "GENERAL"}
          </span>
          
          {/* Lost & Found Type Badge */}
          {(() => {
            const lostFoundDisplay = getLostFoundTypeDisplay(post);
            if (!lostFoundDisplay) return null;
            
            const Icon = lostFoundDisplay.icon;
            return (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-bold ${lostFoundDisplay.color}`}
              >
                <Icon size={12} />
                <span>{lostFoundDisplay.label}</span>
              </motion.div>
            );
          })()}
        </div>
        
        <span
          className={`px-2 py-1 rounded text-xs ${
            post.status === "open"
              ? "bg-green-100 text-green-800"
              : "bg-gray-100 text-gray-800"
          }`}
        >
          {post.status || "open"}
        </span>
      </div>

      {/* Title */}
      <h2 className="text-xl font-bold mb-2 text-gray-800 line-clamp-1">{post.title}</h2>

      {/* Author & Time */}
      <p className="text-sm text-gray-600 mb-4 flex items-center">
        By {post.author_name} • 
        <span className="flex items-center ml-1" title={new Date(post.created_at * 1000).toLocaleString('en-US', { 
          timeZone: 'Africa/Cairo',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        })}>
          <Clock className="w-3 h-3 mr-1" />
          {timeAgo || 'Just now'}
        </span>
      </p>

      {/* Description preview */}
      <p className="text-gray-700 mb-4 line-clamp-2 leading-relaxed">{post.description}</p>

      {/* Image preview */}
      {images.length > 0 && (
        <div className="relative mb-4 overflow-hidden rounded-xl">
          <img
            src={fullUrl(images[0])}
            alt="post-img"
            className="w-full h-52 object-cover transition-transform duration-500 hover:scale-105"
          />
          {images.length > 1 && (
            <div className="absolute bottom-3 right-3 bg-black/70 text-white text-xs font-medium px-3 py-1.5 rounded-full backdrop-blur-sm">
              +{images.length - 1} more
            </div>
          )}
        </div>
      )}

      {/* Location */}
      {post.location && (
        <div className="mt-4 pt-3 border-t border-gray-100">
          <p className="text-sm text-gray-600 font-medium">📍 {post.location}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between mt-4">
        <div className="flex items-center space-x-4">
          <button 
            onClick={handleLike} 
            disabled={isDeleting}
            className={`flex items-center space-x-1 ${isLiked ? 'text-red-500' : 'text-gray-500 hover:text-red-500'} disabled:opacity-50`}
            aria-label={isLiked ? 'Unlike post' : 'Like post'}
          >
            {isLiked ? <FaHeart className="text-red-500" /> : <FaRegHeart />}
            <span>{post.likes_count || 0}</span>
          </button>
          <Link 
            to={`/post/${post.id}`} 
            className="flex items-center space-x-1 text-gray-500 hover:text-blue-500"
            aria-label="View comments"
          >
            <FaComment />
            <span>{post.comments_count || 0}</span>
          </Link>
          <button 
            className="text-gray-500 hover:text-green-500 disabled:opacity-50"
            aria-label="Share post"
            disabled={isDeleting}
          >
            <FaShare />
          </button>
        </div>
        <div className="flex items-center space-x-2">
          <button 
            onClick={handleBookmark}
            disabled={isDeleting}
            className={`p-1 ${isBookmarked ? 'text-blue-500' : 'text-gray-500 hover:text-blue-500'} disabled:opacity-50`}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Save post'}
          >
            {isBookmarked ? <FaBookmark /> : <FaRegBookmark />}
          </button>
          <div className="relative">
            <button 
              onClick={() => setShowOptions(!showOptions)}
              className="text-gray-500 hover:text-gray-700 p-1 disabled:opacity-50"
              disabled={isDeleting}
              aria-label="More options"
              aria-expanded={showOptions}
              aria-controls="post-options"
            >
              <FaEllipsisH />
            </button>
            {showOptions && (
              <div 
                id="post-options"
                className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-10 border border-gray-200"
                onMouseLeave={() => setShowOptions(false)}
              >
                {post.is_owner ? (
                  <>
                    <button 
                      onClick={handleEdit}
                      className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                      disabled={isDeleting}
                    >
                      <FaEdit className="mr-2" /> Edit Post
                    </button>
                    <button 
                      onClick={handleDelete}
                      disabled={isDeleting}
                      className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <FaTrash className="mr-2" /> 
                      {isDeleting ? 'Deleting...' : 'Delete Post'}
                    </button>
                  </>
                ) : (
                  <button 
                    className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                    onClick={() => {
                      showError('Report feature coming soon');
                      setShowOptions(false);
                    }}
                  >
                    Report Post
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </motion.div>
  );
}