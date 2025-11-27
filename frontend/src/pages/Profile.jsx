import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from '../api/api';
import { FiClock, FiMapPin, FiMessageCircle, FiHeart, FiShare2, FiMoreHorizontal } from 'react-icons/fi';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { motion } from 'framer-motion';

const formatPostDate = (timestamp) => {
  const now = new Date();
  const postDate = new Date(timestamp * 1000);
  const today = now.toDateString();
  const yesterday = new Date(now.setDate(now.getDate() - 1)).toDateString();
  
  const timeStr = postDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  if (postDate.toDateString() === today) {
    return <><FiClock className="mr-1 inline" size={12} /><span>Today at {timeStr}</span></>;
  } else if (postDate.toDateString() === yesterday) {
    return <><FiClock className="mr-1 inline" size={12} /><span>Yesterday at {timeStr}</span></>;
  } else {
    const dateStr = postDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return <><FiClock className="mr-1 inline" size={12} /><span>{dateStr} at {timeStr}</span></>;
  }
};

const getFullImageUrl = (imagePath) => {
  if (!imagePath || imagePath.startsWith('http') || imagePath.startsWith('blob:')) {
    return imagePath;
  }
  return `http://localhost:8000/${imagePath.replace(/^[\/\\]+/, '')}`;
};

export default function Profile({ user, setPage }) {
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const isMounted = useRef(true);
  
  // Randomly select one of the no posts images
  const noPostsImages = ['/no.posts.png', '/noo.posts.png'];
  const randomNoPostsImage = noPostsImages[Math.floor(Math.random() * noPostsImages.length)];

  const categories = [
    { id: 'all', name: 'All Posts' },
    { id: 'lost_found', name: 'Lost & Found' },
    { id: 'exchange', name: 'Exchange' },
    { id: 'announcement', name: 'Announcements' },
    { id: 'help', name: 'Help & Support' }
  ];

  const loadPosts = useCallback(async () => {
    try {
      setIsLoading(true);
      console.log('Fetching posts for user:', user);
      
      // Try both with and without /posts since baseURL already has /api
      let postsData = [];
      try {
        // First, try to get the user's ID
        const userId = user?.id || user?._id || user?.user_id;
        
        if (!userId) {
          throw new Error('User ID is not available');
        }
        
        // Try different possible endpoints
        try {
          // Try endpoint: /posts?authorId=userId
          const response = await axios.get(`/posts?authorId=${userId}`);
          postsData = Array.isArray(response.data) ? response.data : response.data.posts || [];
          console.log('Fetched posts using authorId:', postsData);
        } catch (e) {
          console.log('Trying alternative endpoint...');
          // If that fails, try endpoint: /posts and filter client-side
          const response = await axios.get('/posts');
          const allPosts = Array.isArray(response.data) ? response.data : response.data.posts || [];
          
          // Filter posts by user
          postsData = allPosts.filter(post => {
            const postAuthorId = post.author_id || post.userId || post.user_id || post.author?._id || post.author?.id;
            return postAuthorId && postAuthorId.toString() === userId.toString();
          });
          console.log('Filtered posts by user ID:', postsData);
        }
      } catch (error) {
        console.error('Error fetching posts:', error);
        // If all else fails, return an empty array
        postsData = [];
      }
      
      if (!isMounted.current) return;
      
      console.log('Raw posts data:', postsData);
      
      if (postsData && postsData.length > 0) {
        const userPosts = postsData.filter(p => {
          if (!p) return false;
          
          // Try different possible user identifier fields
          const userId = user?.id || user?._id || user?.user_id;
          const authorId = p.author_id || p.userId || p.user_id || p.author?._id || p.author?.id;
          const authorName = p.author_name || p.authorName || p.author?.name || p.author?.displayName || p.author?.username;
          const userDisplayName = user?.displayName || user?.name || user?.username;
          
          const isMatch = 
            (authorId && userId && authorId.toString() === userId.toString()) ||
            (authorName && userDisplayName && 
             authorName.toLowerCase() === userDisplayName.toLowerCase());
            
          console.log('Post:', p.id || p._id, {
            'Author ID': authorId,
            'User ID': userId,
            'Author Name': authorName,
            'User Display Name': userDisplayName,
            'Match': isMatch
          });
          
          return isMatch;
        });
        
        console.log('Filtered user posts:', userPosts);
        
        const processedPosts = userPosts.map(p => ({
          ...p,
          images: Array.isArray(p.images) 
            ? p.images.map(img => getFullImageUrl(img))
            : (() => {
                try {
                  return JSON.parse(p.images || '[]').map(img => getFullImageUrl(img));
                } catch (e) {
                  console.error('Error parsing post images:', e);
                  return [];
                }
              })()
        }));
        
        setPosts(processedPosts);
      } else {
        setPosts([]);
      }
      setError(null);
    } catch (err) {
      console.error('Error loading posts:', err);
      setError('Failed to load posts. Please try again later.');
      setPosts([]);
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    isMounted.current = true;
    
    if (user?.id || user?.displayName) {
      loadPosts();
    } else {
      setIsLoading(false);
    }
    
    return () => {
      isMounted.current = false;
    };
  }, [user, loadPosts]);

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto p-4 text-center">
        <p>Please log in to view your profile</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in px-4 py-6">
      {/* Profile Header */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <div className="flex flex-col md:flex-row items-center md:items-start space-y-4 md:space-y-0 md:space-x-6">
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-4xl font-bold">
            {user.displayName?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 text-center md:text-left">
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{user.displayName}</h1>
            <p className="text-gray-600 mt-1">{user.email}</p>
            
            {/* Stats */}
            <div className="flex flex-wrap justify-center md:justify-start gap-4 mt-4">
              <div className="bg-gray-50 rounded-lg px-4 py-2 text-center">
                <div className="text-2xl font-bold text-blue-600">{posts.length}</div>
                <div className="text-sm text-gray-500">Posts</div>
              </div>
              <div className="bg-gray-50 rounded-lg px-4 py-2 text-center">
                <div className="text-2xl font-bold text-green-600">
                  {posts.filter(p => p.status === 'resolved').length}
                </div>
                <div className="text-sm text-gray-500">Resolved</div>
              </div>
              <div className="bg-gray-50 rounded-lg px-4 py-2 text-center">
                <div className="text-2xl font-bold text-yellow-500">15</div>
                <div className="text-sm text-gray-500">Points</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Posts Section */}
      <div className="mb-8">
        <h2 className="text-xl font-bold text-gray-900 mb-6 pb-2 border-b border-gray-100">My Posts</h2>
        
        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6 rounded">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {isLoading ? (
          <div className="space-y-6">
            {/* Profile Header Skeleton */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <div className="flex items-center space-x-4">
                <Skeleton circle width={80} height={80} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                <div className="flex-1 space-y-2">
                  <Skeleton width={200} height={24} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                  <Skeleton width={150} height={16} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                  <Skeleton width={250} height={14} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                </div>
              </div>
              <div className="mt-4 flex space-x-4">
                <Skeleton width={80} height={10} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                <Skeleton width={100} height={10} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                <Skeleton width={80} height={10} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
              </div>
            </div>
            
            {/* Posts Skeleton */}
            <h2 className="text-xl font-bold text-gray-900 mb-6 pb-2 border-b border-gray-100">
              <Skeleton width={100} height={24} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
            </h2>
            
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="p-4 flex items-center justify-between border-b border-gray-100">
                  <div className="flex items-center">
                    <Skeleton circle width={40} height={40} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                    <div className="ml-3">
                      <Skeleton width={120} height={16} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                      <Skeleton width={80} height={12} className="mt-1" baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                    </div>
                  </div>
                  <Skeleton width={24} height={24} circle={true} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                </div>
                <div className="p-4">
                  <Skeleton width="80%" height={20} className="mb-3" baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                  <Skeleton count={2} className="mb-3" baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                  <Skeleton height={300} className="rounded-lg mb-3" baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100">
                    <div className="flex space-x-4">
                      <Skeleton width={60} height={20} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                      <Skeleton width={60} height={20} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                      <Skeleton width={60} height={20} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                    </div>
                    <Skeleton width={100} height={16} baseColor="#f3f4f6" highlightColor="#e5e7eb" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <img 
              src={randomNoPostsImage} 
              alt="No posts" 
              className="w-64 h-64 mx-auto mb-3 object-contain"
            />
            <h3 className="text-xl font-bold text-gray-800 mb-2">Create your first post</h3>
            <p className="text-sm text-gray-500 mb-6">Let this space your own</p>
            <button
              onClick={() => setPage('create')}
              className="bg-primary-red text-white px-6 py-2 rounded-full hover:bg-red-600 transition-colors duration-200 text-sm font-medium"
            >
              Create
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <motion.div
                key={post.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-xl shadow-sm overflow-hidden"
              >
                {/* Post Header */}
                <div className="p-4 flex items-center justify-between border-b border-gray-100">
                  <div className="flex items-center">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white font-medium">
                      {(post.author_name || 'U')[0].toUpperCase()}
                    </div>
                    <div className="ml-3">
                      <div className="font-semibold text-sm">{post.author_name || 'Anonymous'}</div>
                      <div className="text-xs text-gray-500 flex items-center">
                        {formatPostDate(post.created_at)}
                      </div>
                    </div>
                  </div>
                  <button className="text-gray-400 hover:text-gray-600">
                    <FiMoreHorizontal size={20} />
                  </button>
                </div>
                
                {/* Post Content */}
                <div className="p-4">
                  {post.title && (
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">{post.title}</h3>
                  )}
                  
                  {post.description && (
                    <p className="text-gray-700 mb-3 whitespace-pre-line">{post.description}</p>
                  )}
                  
                  {/* Post Images */}
                  {post.images?.length > 0 && (
                    <div className="mt-3 grid gap-2 grid-cols-1">
                      {post.images.map((img, idx) => (
                        <div 
                          key={idx} 
                          className="relative rounded-lg overflow-hidden bg-gray-100 cursor-pointer"
                          style={{ height: '400px' }}
                          onClick={() => setSelectedImage({
                            imageUrl: img,
                            description: post.description || post.title || 'No description'
                          })}
                        >
                          <img 
                            src={img} 
                            alt={`Post ${idx + 1}`}
                            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                            onError={(e) => e.target.src = 'https://via.placeholder.com/500x300?text=Image+Not+Available'}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {/* Post Meta */}
                  <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <button className="flex items-center text-gray-500 hover:text-red-500">
                        <FiHeart size={18} className="mr-1" />
                        <span className="text-sm">{post.likes_count || 0}</span>
                      </button>
                      <button className="flex items-center text-gray-500 hover:text-blue-500">
                        <FiMessageCircle size={18} className="mr-1" />
                        <span className="text-sm">{post.comments_count || 0}</span>
                      </button>
                      <button className="flex items-center text-gray-500 hover:text-green-500">
                        <FiShare2 size={18} className="mr-1" />
                        <span className="text-sm">Share</span>
                      </button>
                    </div>
                    
                    {post.location && (
                      <div className="flex items-center text-sm text-gray-500">
                        <FiMapPin size={14} className="mr-1 text-red-500" />
                        {post.location}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Image Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setSelectedImage(null);
            }}
            className="absolute top-4 right-4 text-white hover:text-gray-300 p-2"
          >
            ✕
          </button>
          <div className="max-w-4xl w-full max-h-[80vh] overflow-hidden">
            <img 
              src={selectedImage.imageUrl} 
              alt="Full size"
              className="w-full h-auto max-h-[70vh] object-contain"
            />
            {selectedImage.description && (
              <div className="mt-4 p-4 bg-white/10 backdrop-blur-sm rounded-lg text-white">
                <p>{selectedImage.description}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
