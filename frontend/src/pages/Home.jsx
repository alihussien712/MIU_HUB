import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from '../api/api';
import { 
  FiSearch, FiPlus, FiMapPin, FiClock, FiHeart, FiLogOut,
  FiMessageCircle, FiShare2, FiBookmark, FiMoreHorizontal, 
  FiX, FiRefreshCw, FiAlertCircle, FiBell, FiSend,
  FiLayers, FiLifeBuoy, FiTrendingUp, FiCalendar
} from 'react-icons/fi';
import { FaHeart } from 'react-icons/fa';
import { PostSkeleton } from '../components/Skeleton';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../components/Toast/Toast';

const POLLING_INTERVAL = 300000;

const categories = [
  {
    id: 'all',
    name: 'All Posts',
    description: 'See everything people are talking about',
    icon: FiLayers,
    activeClasses: 'border-slate-200 bg-white/90 text-slate-900 shadow-slate-200/80 shadow-lg',
    iconActiveClasses: 'bg-slate-100 text-slate-700',
    chipActiveClasses: 'bg-slate-900 text-white shadow-slate-400/70'
  },
  {
    id: 'lost_found',
    name: 'Lost & Found',
    description: 'Report or recover lost belongings on campus',
    icon: FiMapPin,
    activeClasses: 'border-amber-200 bg-amber-50 text-amber-900 shadow-[0_18px_40px_rgba(251,191,36,0.35)]',
    iconActiveClasses: 'bg-amber-100 text-amber-700',
    chipActiveClasses: 'bg-amber-500 text-white shadow-amber-200/90'
  },
  {
    id: 'exchange',
    name: 'Exchange',
    description: 'Buy, sell, or trade items with other students',
    icon: FiRefreshCw,
    activeClasses: 'border-emerald-200 bg-emerald-50 text-emerald-900 shadow-[0_18px_40px_rgba(16,185,129,0.25)]',
    iconActiveClasses: 'bg-emerald-100 text-emerald-700',
    chipActiveClasses: 'bg-emerald-500 text-white shadow-emerald-200/90'
  },
  {
    id: 'announcement',
    name: 'Announcements',
    description: 'Campus-wide updates',
    icon: FiBell,
    activeClasses: 'border-blue-200 bg-blue-50 text-blue-900 shadow-[0_18px_40px_rgba(59,130,246,0.25)]',
    iconActiveClasses: 'bg-blue-100 text-blue-700',
    chipActiveClasses: 'bg-blue-600 text-white shadow-blue-200/90'
  },
  {
    id: 'help',
    name: 'Help & Support',
    description: 'Helping hands around campus',
    icon: FiLifeBuoy,
    activeClasses: 'border-rose-200 bg-rose-50 text-rose-900 shadow-[0_18px_40px_rgba(244,114,182,0.25)]',
    iconActiveClasses: 'bg-rose-100 text-rose-700',
    chipActiveClasses: 'bg-rose-500 text-white shadow-rose-200/90'
  }
];

const SIDEBAR_REFRESH_INTERVAL = 600000; // 10 minutes

const truncateWords = (text = '', limit = 12) => {
  if (!text) return 'Untitled post';
  const words = text.trim().split(/\s+/);
  if (words.length <= limit) return text.trim();
  return `${words.slice(0, limit).join(' ')}…`;
};

const formatEventDate = (value) => {
  if (!value) return 'Date TBA';
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
};

const getAvatarLetter = (name = '') => (name?.trim()?.[0] || 'U').toUpperCase();

const formatPostDate = (timestamp) => {
  const now = new Date();
  const postDate = new Date(timestamp * 1000);
  const today = now.toDateString();
  const yesterday = new Date(now.setDate(now.getDate() - 1)).toDateString();
  
  const timeStr = postDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  if (postDate.toDateString() === today) {
    return <><FiClock className="mr-1" size={12} /><span>Today at {timeStr}</span></>;
  } else if (postDate.toDateString() === yesterday) {
    return <><FiClock className="mr-1" size={12} /><span>Yesterday at {timeStr}</span></>;
  } else {
    const dateStr = postDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return <><FiClock className="mr-1" size={12} /><span>{dateStr} at {timeStr}</span></>;
  }
};

const formatCommentTimestamp = (timestamp) => {
  if (!timestamp) return 'Just now';
  const now = Date.now();
  const created = new Date(timestamp * 1000);
  const diff = Math.max(0, now - created.getTime());
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return created.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const getFullImageUrl = (imagePath) => {
  if (!imagePath || imagePath.startsWith('http') || imagePath.startsWith('blob:')) {
    return imagePath;
  }
  return `http://localhost:8000/${imagePath.replace(/^[\/\\]+/, '')}`;
};

export default function Home({ onLogout, user, searchQuery }) {
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [events, setEvents] = useState([]);
  const [sidebarLoading, setSidebarLoading] = useState({ trending: false, events: false });
  const [sidebarError, setSidebarError] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [hasNewPosts, setHasNewPosts] = useState(false);
  const [error, setError] = useState(null);
  const [likeStatus, setLikeStatus] = useState({});
  const [likeCount, setLikeCount] = useState({});
  const [isLiking, setIsLiking] = useState({});
  const [scrollGlow, setScrollGlow] = useState(0);
  const [comments, setComments] = useState({});
  const [commentInput, setCommentInput] = useState({});
  const [commentCount, setCommentCount] = useState({});
  const [isCommenting, setIsCommenting] = useState({});
  const [expandedComments, setExpandedComments] = useState({});
  const isMounted = useRef(true);
  const timeoutRef = useRef(null);
  const textareaRefs = useRef({});
  const postRefs = useRef({});
  const lastFetchRef = useRef(0);
  const lastCommentSyncRef = useRef({});
  const { showSuccess, showError, showLoading, dismissToast, updateToast } = useToast();
  const isPostVisible = useCallback((postId) => {
    if (typeof window === 'undefined') return false;
    const node = postRefs.current[postId];
    if (!node) return false;
    const rect = node.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > 0;
  }, []);

  const handleOpenTrendingPost = useCallback((postId) => {
    if (!postId) return;
    const node = postRefs.current[postId];
    if (!node) {
      showError('Post is not visible yet. Try refreshing the feed.');
      return;
    }

    const highlightClasses = ['ring-4', 'ring-red-300', 'ring-offset-2', 'ring-offset-white'];
    node.classList.add(...highlightClasses);
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => node.classList.remove(...highlightClasses), 1200);
  }, [showError]);

  const hydrateLikeMetadata = useCallback(async (postList = []) => {
    if (!Array.isArray(postList) || postList.length === 0) return;

    const counts = {};
    postList.forEach((post) => {
      const baseCount = typeof post.likes_count === 'number'
        ? post.likes_count
        : typeof post.like_count === 'number'
          ? post.like_count
          : 0;
      counts[post.id] = baseCount;
    });

    setLikeCount((prev) => ({ ...prev, ...counts }));

    const statusTargets = postList.slice(0, 50);
    if (statusTargets.length === 0) return;

    try {
      const results = await Promise.allSettled(
        statusTargets.map((post) =>
          axios
            .get('/likes/status', { params: { post_id: post.id } })
            .then((res) => ({ id: post.id, liked: !!res.data?.liked }))
        )
      );

      if (!isMounted.current) return;

      const nextStatuses = {};
      results.forEach((result) => {
        if (result.status === 'fulfilled' && result.value) {
          nextStatuses[result.value.id] = result.value.liked;
        }
      });

      if (Object.keys(nextStatuses).length) {
        setLikeStatus((prev) => ({ ...prev, ...nextStatuses }));
      }
    } catch (statusError) {
      console.warn('Failed to hydrate like statuses', statusError);
    }
  }, []);

  const hydrateCommentMetadata = useCallback((postList = []) => {
    if (!Array.isArray(postList) || postList.length === 0) return;
    const counts = {};
    postList.forEach((post) => {
      const baseCount = typeof post.comments_count === 'number'
        ? post.comments_count
        : typeof post.comment_count === 'number'
          ? post.comment_count
          : 0;
      counts[post.id] = baseCount;
    });

    setCommentCount((prev) => ({ ...prev, ...counts }));
  }, []);

  const fetchPosts = useCallback(async (isRefresh = false) => {
    if (!isMounted.current) return;
    
    try {
      isRefresh ? setIsRefreshing(true) : setIsLoading(true);
      setError(null);

      const params = new URLSearchParams({
        last_fetched: isRefresh ? lastFetchRef.current : 0
      });

      const res = await axios.get(`/posts?${params.toString()}`);
      
      if (!isMounted.current) return;
      
      if (!res.data || !res.data.posts) {
        throw new Error('Invalid response format from server');
      }
      
      const { posts: fetchedPosts = [], has_new_posts: newPostsAvailable = false, timestamp = Date.now() } = res.data;
      
      const processedPosts = (fetchedPosts || []).map(p => ({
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

      if (isRefresh && newPostsAvailable) {
        setPosts(prev => [...processedPosts, ...prev]);
        setHasNewPosts(true);
        hydrateLikeMetadata(processedPosts);
        
        // Clear any existing timeout
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        
        // Set new timeout
        timeoutRef.current = setTimeout(() => {
          if (isMounted.current) {
            setHasNewPosts(false);
          }
        }, 5000);
      } else {
        setPosts(processedPosts);
        hydrateLikeMetadata(processedPosts);
      }
      
      if (isMounted.current) {
        lastFetchRef.current = timestamp;
      }
      
    } catch (err) {
      if (isMounted.current) {
        console.error("Failed to fetch posts", err);
        setError(`Failed to load posts: ${err.message || 'Unknown error'}`);
        // Log the actual response for debugging
        if (err.response) {
          console.error('Response data:', err.response.data);
          console.error('Status code:', err.response.status);
        }
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [hydrateLikeMetadata]);

  const fetchSidebarData = useCallback(async () => {
    setSidebarLoading({ trending: true, events: true });
    setSidebarError(null);

    try {
      const [trendRes, eventsRes] = await Promise.all([
        axios.get('/posts/trending'),
        axios.get('/events/upcoming')
      ]);

      if (!isMounted.current) return;

      setTrendingPosts(Array.isArray(trendRes.data?.posts) ? trendRes.data.posts : []);
      setEvents(Array.isArray(eventsRes.data?.events) ? eventsRes.data.events : []);
    } catch (sidebarErr) {
      console.error('Failed to load sidebar data', sidebarErr);
      if (isMounted.current) {
        setSidebarError('Unable to load highlights. Please try again later.');
      }
    } finally {
      if (isMounted.current) {
        setSidebarLoading({ trending: false, events: false });
      }
    }
  }, []);

  // Scroll to top function
  const scrollToTop = useCallback(() => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }, []);

  useEffect(() => {
    isMounted.current = true;
    fetchPosts(false); // Initial load
    fetchSidebarData();
    
    // Scroll to top on initial load
    scrollToTop();
    
    const interval = setInterval(() => {
      if (isMounted.current) {
        fetchPosts(true);
      }
    }, POLLING_INTERVAL);

    const sidebarInterval = setInterval(() => {
      if (isMounted.current) {
        fetchSidebarData();
      }
    }, SIDEBAR_REFRESH_INTERVAL);
    
    return () => {
      isMounted.current = false;
      clearInterval(interval);
      clearInterval(sidebarInterval);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [fetchPosts, fetchSidebarData, scrollToTop]);
  
  // Scroll to top when posts change (on refresh or new posts)
  useEffect(() => {
    if (posts.length > 0) {
      scrollToTop();
    }
  }, [posts, scrollToTop]);

  useEffect(() => {
    const handleScroll = () => {
      const maxScroll = Math.max(document.body.scrollHeight - window.innerHeight, 1);
      const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setScrollGlow(progress);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleToggleLike = useCallback(async (postId) => {
    if (!postId || isLiking[postId]) return;

    const previouslyLiked = likeStatus[postId] ?? false;
    const previousCount = likeCount[postId] ?? 0;

    setIsLiking((prev) => ({ ...prev, [postId]: true }));
    setLikeStatus((prev) => ({ ...prev, [postId]: !previouslyLiked }));
    setLikeCount((prev) => ({
      ...prev,
      [postId]: Math.max(0, previousCount + (previouslyLiked ? -1 : 1))
    }));

    try {
      const { data } = await axios.post('/likes/toggle', { post_id: postId });
      if (!isMounted.current) return;

      setLikeStatus((prev) => ({ ...prev, [postId]: !!data?.liked }));
      setLikeCount((prev) => ({
        ...prev,
        [postId]: typeof data?.count === 'number' ? data.count : prev[postId]
      }));
    } catch (toggleError) {
      console.error('Failed to toggle like', toggleError);
      if (!isMounted.current) return;
      setLikeStatus((prev) => ({ ...prev, [postId]: previouslyLiked }));
      setLikeCount((prev) => ({ ...prev, [postId]: previousCount }));
    } finally {
      if (!isMounted.current) return;
      setIsLiking((prev) => ({ ...prev, [postId]: false }));
    }
  }, [isLiking, likeStatus, likeCount]);

  const adjustTextareaHeight = useCallback((postId) => {
    const textarea = textareaRefs.current[postId];
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  }, []);

  const refreshCommentCount = useCallback(async (postId, options = {}) => {
    if (!postId) return;
    const { force = false } = options;
    const lastSync = lastCommentSyncRef.current[postId] || 0;
    if (!force && Date.now() - lastSync < POLLING_INTERVAL / 2) {
      return;
    }

    try {
      const { data } = await axios.get('/comments/count', { params: { post_id: postId } });
      if (!isMounted.current) return;
      setCommentCount((prev) => ({ ...prev, [postId]: data?.count ?? prev[postId] ?? 0 }));
      lastCommentSyncRef.current[postId] = Date.now();
    } catch (countError) {
      console.warn('Failed to refresh comment count', countError);
    }
  }, []);

  const loadCommentsForPost = useCallback(async (postId, options = {}) => {
    if (!postId) return;
    const { silent = false } = options || {};
    try {
      if (!silent) {
        setComments((prev) => ({
          ...prev,
          [postId]: prev[postId] ? [...prev[postId]] : []
        }));
      }
      const [listRes, countRes] = await Promise.all([
        axios.get('/comments/list', { params: { post_id: postId } }),
        axios.get('/comments/count', { params: { post_id: postId } })
      ]);

      if (!isMounted.current) return;

      setComments((prev) => ({ ...prev, [postId]: listRes.data || [] }));
      setCommentCount((prev) => ({ ...prev, [postId]: countRes.data?.count ?? (listRes.data?.length || 0) }));
      lastCommentSyncRef.current[postId] = Date.now();
    } catch (commentError) {
      console.error('Failed to load comments', commentError);
      if (!silent) {
        showError('Failed to load comments');
      }
    }
  }, [showError]);

  const handleCommentInputChange = useCallback((postId, value) => {
    setCommentInput((prev) => ({ ...prev, [postId]: value }));
    requestAnimationFrame(() => adjustTextareaHeight(postId));
  }, [adjustTextareaHeight]);

  const handleAddComment = useCallback(async (postId) => {
    const content = (commentInput[postId] || '').trim();
    if (!content || isCommenting[postId]) return;

    const optimisticComment = {
      id: `temp-${Date.now()}`,
      post_id: postId,
      user_id: user?.id,
      author_name: user?.displayName || 'You',
      content,
      created_at: Math.floor(Date.now() / 1000)
    };

    setIsCommenting((prev) => ({ ...prev, [postId]: true }));
    setComments((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), optimisticComment]
    }));
    setCommentCount((prev) => ({
      ...prev,
      [postId]: (prev[postId] ?? 0) + 1
    }));
    setCommentInput((prev) => ({ ...prev, [postId]: '' }));
    adjustTextareaHeight(postId);

    const toastId = showLoading('Posting comment...');

    try {
      const { data } = await axios.post('/comments/add', {
        post_id: postId,
        content
      });

      if (!isMounted.current) return;

      setComments((prev) => ({
        ...prev,
        [postId]: (prev[postId] || [])
          .filter((c) => c.id !== optimisticComment.id)
          .concat(data?.comment ? [data.comment] : [])
      }));
      updateToast(toastId, 'success', 'Comment posted!');
    } catch (sendError) {
      console.error('Failed to post comment', sendError);
      if (isMounted.current) {
        setComments((prev) => ({
          ...prev,
          [postId]: (prev[postId] || []).filter((c) => c.id !== optimisticComment.id)
        }));
        setCommentCount((prev) => ({
          ...prev,
          [postId]: Math.max(0, (prev[postId] ?? 1) - 1)
        }));
        setCommentInput((prev) => ({ ...prev, [postId]: content }));
      }
      updateToast(toastId, 'error', 'Failed to post comment');
    } finally {
      if (!isMounted.current) return;
      setIsCommenting((prev) => ({ ...prev, [postId]: false }));
    }
  }, [commentInput, isCommenting, user, adjustTextareaHeight, showLoading, updateToast]);

  useEffect(() => {
    if (!posts.length) return;
    hydrateCommentMetadata(posts);
    let frame = requestAnimationFrame(() => {
      posts.forEach((post) => {
        if (isPostVisible(post.id)) {
          refreshCommentCount(post.id, { force: true });
        }
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [posts, hydrateCommentMetadata, isPostVisible, refreshCommentCount]);

  useEffect(() => {
    if (!posts.length) return;
    const interval = setInterval(() => {
      posts.forEach((post) => {
        if (!expandedComments[post.id]) return;
        if (!isPostVisible(post.id)) return;
        const lastSync = lastCommentSyncRef.current[post.id] || 0;
        if (Date.now() - lastSync < POLLING_INTERVAL / 2) {
          return;
        }
        loadCommentsForPost(post.id, { silent: true });
      });
    }, POLLING_INTERVAL);

    return () => clearInterval(interval);
  }, [posts, expandedComments, isPostVisible, loadCommentsForPost]);

  const toggleComments = useCallback((postId) => {
    setExpandedComments((prev) => {
      const next = { ...prev, [postId]: !prev[postId] };
      if (!prev[postId]) {
        loadCommentsForPost(postId);
      }
      return next;
    });
  }, [loadCommentsForPost]);

  const filtered = posts.filter(p => {
    if (filter !== 'all' && p.category !== filter) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return [p.title, p.description, p.content].some(field => 
        field?.toLowerCase().includes(query)
      );
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50 relative flex flex-col xl:flex-row">
      <div
        className="pointer-events-none fixed inset-0 -z-10 transition-opacity duration-700"
        style={{
          background: `linear-gradient(135deg, rgba(248,113,113,${0.15 + scrollGlow * 0.35}), rgba(14,165,233,${0.1 + scrollGlow * 0.25}), rgba(244,114,182,${0.12 + scrollGlow * 0.3}))`,
          opacity: 0.65 + scrollGlow * 0.25
        }}
        aria-hidden="true"
      ></div>
      <div className="pointer-events-none fixed inset-0 -z-20 bg-white/50 blur-3xl" aria-hidden="true"></div>
      {/* Header */}
      {/* Left Sidebar with Filters */}
      <div className="w-full xl:w-60 bg-white/75 backdrop-blur-xl border-b xl:border-r border-white/50 shadow-lg p-4 sticky top-16 z-30 xl:h-[calc(100vh-4rem)]">
        <div className="sticky top-24">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 px-2">Categories</h3>
          <div className="space-y-2">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = filter === cat.id;
              return (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setFilter(cat.id)}
                  aria-pressed={isActive}
                  className={`w-full text-left px-3 py-3 rounded-xl border transition-all duration-200 flex items-center gap-3 ${
                    isActive
                      ? cat.activeClasses
                      : 'border-transparent text-gray-700 hover:border-gray-200 hover:bg-white/70'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center w-10 h-10 rounded-2xl transition-colors ${
                      isActive ? cat.iconActiveClasses : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    <Icon size={18} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold tracking-tight">{cat.name}</span>
                    <span className="block text-xs text-gray-500">{cat.description}</span>
                  </span>
                  {isActive && (
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      
      {/* Main Content */}
      <div className="flex-1 w-full max-w-4xl mx-auto px-4 py-4">
        {/* Image Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setSelectedImage(null)}
        >
          <button 
            onClick={() => setSelectedImage(null)}
            className="absolute top-4 right-4 text-white hover:text-gray-300 p-2"
          >
            <FiX size={24} />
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

        <div className="sticky top-16 z-40 bg-white/70 backdrop-blur-xl rounded-xl shadow-lg p-4 mb-4 border border-white/60 md:hidden">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <select 
              id="category-filter"
              name="categoryFilter"
              value={filter} 
              onChange={e => setFilter(e.target.value)}
              className="bg-gray-50 border border-gray-200 text-sm rounded-full focus:ring-red-500 pl-3 pr-8 py-2"
              aria-label="Filter by category"
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          
          <div className="flex overflow-x-auto gap-2 mt-3 pb-1">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = filter === cat.id;
              return (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setFilter(cat.id)}
                  aria-pressed={isActive}
                  className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${
                    isActive ? cat.chipActiveClasses : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <Icon size={14} />
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* New Posts Notification */}
        <AnimatePresence>
          {hasNewPosts && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50"
            >
              <div className="bg-green-500 text-white px-4 py-2 rounded-full shadow-lg flex items-center space-x-2 text-sm">
                <FiRefreshCw />
                <span>New posts added!</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4">
            <div className="flex">
              <FiAlertCircle className="h-5 w-5 text-red-500 mr-3" />
              <div>
                <p className="text-sm text-red-700">{error}</p>
                <button 
                  onClick={() => fetchPosts(true)}
                  className="mt-2 text-sm font-medium text-red-600 hover:text-red-500 flex items-center"
                >
                  <FiRefreshCw className="mr-1 h-4 w-4" />
                  Try again
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Posts Feed */}
        {isLoading ? (
          <div className="space-y-6">
            {[...Array(3)].map((_, i) => (
              <PostSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl shadow-sm p-8 text-center"
          >
            <div className="text-5xl mb-4">📭</div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">No posts found</h3>
            <p className="text-gray-500 mb-6">Try adjusting your search or be the first to create a post!</p>
            <button 
              onClick={() => { setSearch(''); setFilter('all'); }}
              className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-full font-medium shadow-md text-sm"
            >
              Reset Filters
            </button>
          </motion.div>
        ) : (
          <motion.div className="w-full max-w-2xl mx-auto space-y-4">
            {filtered.map((post, idx) => {
              const liked = likeStatus[post.id] ?? false;
              const likeDisplayCount = likeCount[post.id] ?? (
                typeof post.likes_count === 'number'
                  ? post.likes_count
                  : typeof post.like_count === 'number'
                    ? post.like_count
                    : 0
              );
              const liking = isLiking[post.id];
              const isExpanded = !!expandedComments[post.id];
              const commentValue = commentInput[post.id] || '';
              const commentList = comments[post.id] || [];
              const commenting = !!isCommenting[post.id];
              const currentCommentCount = commentCount[post.id] ?? (post.comments_count ?? post.comment_count ?? 0);
              const canSendComment = commentValue.trim().length > 0;

              return (
                <motion.div
                  key={`${post.id}-${idx}`}
                  ref={(el) => {
                    if (el) {
                      postRefs.current[post.id] = el;
                    } else {
                      delete postRefs.current[post.id];
                    }
                  }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white/80 backdrop-blur-xl rounded-xl shadow-[0_20px_45px_rgba(15,23,42,0.08)] hover:shadow-[0_25px_60px_rgba(15,23,42,0.12)] border border-white/70 overflow-hidden transition-shadow duration-300"
                >
                  {/* Post Header */}
                  <div className="p-3 flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-r from-red-500 to-pink-500 flex items-center justify-center text-white font-bold">
                        {(post.author_name || 'U')[0].toUpperCase()}
                      </div>
                      <div className="ml-3">
                        <div className="font-semibold text-sm">{post.author_name || 'Anonymous'}</div>
                        <div className="text-xs text-gray-500 flex items-center">
                          {formatPostDate(post.created_at)}
                        </div>
                      </div>
                    </div>
                    <button className="text-gray-500 hover:bg-gray-100 p-1 rounded-full">
                      <FiMoreHorizontal size={20} />
                    </button>
                  </div>

                  {/* Post Description */}
                  {(post.title || post.description) && (
                    <div className="px-3 pb-3 space-y-1">
                      {post.title && (
                        <h3 className="text-base font-semibold text-gray-900">
                          {post.title}
                        </h3>
                      )}
                      {post.description && (
                        <p className="text-sm text-gray-700 whitespace-pre-line">
                          {post.description}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Post Image */}
                  {post.images?.[0] && (
                    <div
                      className="relative w-full bg-gray-100 cursor-pointer"
                      style={{ height: '400px' }}
                      onClick={() => setSelectedImage({
                        imageUrl: post.images[0],
                        description: post.description || post.title || 'No description'
                      })}
                    >
                      <img
                        src={post.images[0]}
                        alt="Post"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        onError={(e) => (e.target.src = 'https://via.placeholder.com/500x300?text=Image+Not+Available')}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 hover:opacity-100 transition-opacity flex items-end p-4">
                        <div className="bg-white/80 backdrop-blur-sm rounded-lg p-3 w-full">
                          <h3 className="font-bold text-gray-900 text-sm">{post.title || 'Untitled'}</h3>
                          <div className="flex items-center mt-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                post.category === 'announcement'
                                  ? 'bg-blue-100 text-blue-700'
                                  : post.category === 'lost_found'
                                  ? 'bg-amber-100 text-amber-700'
                                  : post.category === 'exchange'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {categories.find((c) => c.id === post.category)?.name || 'Post'}
                            </span>
                            {post.location && (
                              <div className="flex items-center text-xs text-gray-600 ml-2">
                                <FiMapPin size={12} className="mr-0.5 text-red-500" />
                                {post.location}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Post Actions & Description */}
                  <div className="p-3">
                    <div className="flex justify-between mb-2">
                      <div className="flex space-x-4">
                        <motion.button
                          type="button"
                          onClick={() => handleToggleLike(post.id)}
                          disabled={liking}
                          aria-pressed={liked}
                          aria-label={liked ? 'Unlike post' : 'Like post'}
                          className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed ${liked ? 'text-red-500' : 'text-gray-700 hover:text-red-500'}`}
                          whileTap={{ scale: 0.95 }}
                        >
                          <motion.span
                            key={`heart-${post.id}-${liked}`}
                            animate={{
                              scale: liked ? [1, 1.25, 1] : [1, 0.85, 1.05],
                              rotate: liked ? [0, -8, 0] : [0, 8, 0]
                            }}
                            transition={{ duration: 0.35 }}
                            className={`p-1 rounded-full transition-shadow ${liked ? 'bg-red-100 text-red-500 shadow-[0_0_25px_rgba(248,113,113,0.45)]' : 'bg-white/70 text-gray-500 hover:shadow-[0_0_20px_rgba(248,113,113,0.35)]'}`}
                          >
                            {liked ? (
                              <FaHeart size={16} className="text-red-500" />
                            ) : (
                              <FiHeart size={16} />
                            )}
                          </motion.span>
                          <AnimatePresence mode="wait" initial={false}>
                            <motion.span
                              key={`count-${post.id}-${likeDisplayCount}`}
                              className="text-xs font-semibold tracking-wide"
                              initial={{ y: 4, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: -4, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                            >
                              {likeDisplayCount}
                            </motion.span>
                          </AnimatePresence>
                        </motion.button>
                        <motion.button
                          type="button"
                          onClick={() => toggleComments(post.id)}
                          className={`relative text-gray-700 hover:text-blue-500 ${isExpanded ? 'text-blue-500' : ''}`}
                          animate={isExpanded ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                          transition={isExpanded ? { repeat: Infinity, duration: 1.5, ease: 'easeInOut' } : { duration: 0.2 }}
                        >
                          <FiMessageCircle size={22} />
                          <AnimatePresence>
                            {currentCommentCount > 0 && (
                              <motion.span
                                key={`comment-count-${post.id}-${currentCommentCount}`}
                                className="absolute -top-1 -right-2 text-[10px] font-semibold bg-blue-500 text-white rounded-full px-1.5 py-0.5 shadow"
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.8, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                              >
                                {currentCommentCount}
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </motion.button>
                        <button className="text-gray-700 hover:text-gray-500 transition-colors">
                          <FiShare2 size={20} />
                        </button>
                      </div>
                      <button className="text-gray-700 hover:text-gray-500 transition-colors">
                        <FiBookmark size={20} />
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          key={`comment-panel-${post.id}`}
                          initial={{ opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -10, scale: 0.98 }}
                          transition={{ duration: 0.25 }}
                          className="mt-2 space-y-2"
                        >
                          {commentList.length === 0 ? (
                            <motion.p className="text-xs text-gray-500" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                              Be the first to share something kind.
                            </motion.p>
                          ) : (
                            <AnimatePresence initial={false}>
                              {commentList.map((comment) => (
                                <motion.div
                                  key={comment.id}
                                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                  transition={{ duration: 0.25, type: 'spring', stiffness: 200, damping: 18 }}
                                  className="bg-white/70 border border-white/60 rounded-lg p-2 shadow-sm"
                                >
                                  <div className="flex items-center justify-between text-[11px] text-gray-500">
                                    <span className="font-semibold text-gray-800">{comment.author_name || 'Member'}</span>
                                    <span>{formatCommentTimestamp(comment.created_at)}</span>
                                  </div>
                                  <p className="text-sm text-gray-700 mt-1">{comment.content}</p>
                                </motion.div>
                              ))}
                            </AnimatePresence>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <div className="flex items-end gap-2">
                        <textarea
                          id={`comment-${post.id}`}
                          name={`comment-${post.id}`}
                          rows={1}
                          ref={(el) => {
                            if (el) {
                              textareaRefs.current[post.id] = el;
                            }
                          }}
                          value={commentValue}
                          onChange={(e) => handleCommentInputChange(post.id, e.target.value)}
                          placeholder="Add a comment..."
                          className="flex-1 bg-transparent text-sm focus:outline-none resize-none overflow-hidden pr-2"
                          aria-label="Add a comment"
                          maxLength={400}
                        />
                        {(canSendComment || commenting) && (
                          <motion.button
                            type="button"
                            onClick={() => handleAddComment(post.id)}
                            disabled={commenting || !canSendComment}
                            whileTap={{ scale: 0.95 }}
                            animate={commenting ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                            transition={commenting ? { repeat: Infinity, duration: 1.2, ease: 'easeInOut' } : { duration: 0.2 }}
                            className={`flex items-center justify-center rounded-full p-2 text-white ${commenting ? 'bg-blue-300' : 'bg-blue-500 hover:bg-blue-600'} disabled:opacity-60`}
                            aria-label="Post comment"
                          >
                            {commenting ? (
                              <span className="w-4 h-4 border-2 border-white/70 border-t-transparent rounded-full animate-spin"></span>
                            ) : (
                              <FiSend size={16} />
                            )}
                          </motion.button>
                        )}
                      </div>
                      <AnimatePresence>
                        {commenting && (
                          <motion.span
                            key={`posting-${post.id}`}
                            className="mt-2 inline-flex items-center text-xs text-blue-500"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                          >
                            Posting...
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </div>

      {/* Right Sidebar Widget */}
      <aside className="hidden xl:block w-80 pr-6 py-6">
        <div className="sticky top-24 space-y-4">
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-[0_15px_35px_rgba(15,23,42,0.08)] border border-white/70 p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Trending now</p>
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <FiTrendingUp className="text-red-500" />
                  Highlights
                </h3>
              </div>
              {sidebarLoading.trending && <FiRefreshCw className="animate-spin text-gray-400" />}
            </div>
            {sidebarError ? (
              <p className="text-sm text-red-500">{sidebarError}</p>
            ) : (
              <div className="space-y-3">
                {trendingPosts.length === 0 && !sidebarLoading.trending ? (
                  <p className="text-sm text-gray-500">No trending posts yet.</p>
                ) : (
                  trendingPosts.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      className="w-full text-left flex gap-3 p-3 rounded-xl hover:bg-gray-50 transition"
                      onClick={() => handleOpenTrendingPost(post.id)}
                    >
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-red-500 to-pink-400 text-white flex items-center justify-center font-semibold text-sm">
                        {getAvatarLetter(post.author_name)}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-900 line-clamp-2">
                          {truncateWords(post.title || post.description || 'Untitled', 14)}
                        </p>
                        <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                          <span className="flex items-center gap-1"><FiHeart size={12} className="text-red-500" />{post.likes_count ?? 0}</span>
                          <span className="flex items-center gap-1"><FiMessageCircle size={12} className="text-blue-500" />{post.comments_count ?? 0}</span>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-[0_15px_35px_rgba(15,23,42,0.08)] border border-white/70 p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Events</p>
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <FiCalendar className="text-blue-500" />
                  Upcoming
                </h3>
              </div>
              {sidebarLoading.events && <FiRefreshCw className="animate-spin text-gray-400" />}
            </div>
            {sidebarError ? (
              <p className="text-sm text-red-500">{sidebarError}</p>
            ) : (
              <div className="space-y-3">
                {events.length === 0 && !sidebarLoading.events ? (
                  <p className="text-sm text-gray-500">No events scheduled.</p>
                ) : (
                  events.map((event) => (
                    <div key={event.id} className="p-3 rounded-xl border border-gray-100 hover:border-gray-200 transition">
                      <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                        <span className="text-lg" role="img" aria-label="event icon">{event.icon || '📌'}</span>
                        {event.title}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{formatEventDate(event.event_date)}</p>
                      {event.location && <p className="text-xs text-gray-400">{event.location}</p>}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}