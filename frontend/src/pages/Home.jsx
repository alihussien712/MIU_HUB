import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios, { API_URL } from '../api/api';
import { 
  FiSearch, FiPlus, FiMapPin, FiClock, FiHeart, FiLogOut,
  FiMessageCircle, FiMoreHorizontal, 
  FiX, FiRefreshCw, FiAlertCircle, FiBell, FiSend,
  FiLayers, FiLifeBuoy, FiTrendingUp, FiCalendar, FiChevronDown, FiRepeat, FiCheckCircle
} from 'react-icons/fi';
import { FaHeart } from 'react-icons/fa';
import { PostSkeleton } from '../components/Skeleton';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../components/Toast/Toast';
import ImageModal from '../components/ImageModal';
import CategoryButton from '../components/CategoryButton';
import PostHeader from '../components/PostHeader';
import RepostBanner from '../components/RepostBanner';
import Avatar from '../components/Avatar';
import { on, off } from '../realtime/socket';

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

/**
 * Format post timestamp for display
 * 
 * Converts a Unix timestamp to a human-readable format showing relative time.
 * Displays "Today", "Yesterday", or formatted date with time.
 * Includes clock icon for visual enhancement.
 * 
 * @param {number} timestamp - Unix timestamp to format
 * @returns {JSX.Element} Formatted date/time with clock icon
 */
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

/**
 * Format comment timestamp for display
 * 
 * Converts a Unix timestamp to a relative time format for comments.
 * Shows "Just now", minutes, hours, days ago, or formatted date.
 * Optimized for comment display with shorter format.
 * 
 * @param {number} timestamp - Unix timestamp to format
 * @returns {string} Relative time string (e.g., "5m ago", "2h ago")
 */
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

const IMAGE_BASE_URL = API_URL.replace(/\/api\/?$/, '');

const getFullImageUrl = (imagePath) => {
	  if (!imagePath || imagePath.startsWith('http') || imagePath.startsWith('blob:')) {
	    return imagePath;
	  }
	  return `${IMAGE_BASE_URL}/${imagePath.replace(/^[\/\\]+/, '')}`;
	};

export default function Home({ onLogout, user, searchQuery, onViewPost }) {
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [events, setEvents] = useState([]);
  const [sidebarLoading, setSidebarLoading] = useState({ trending: false, events: false });
  const [sidebarError, setSidebarError] = useState(null);
  const [sidebarTab, setSidebarTab] = useState('events');
  const [selectedImage, setSelectedImage] = useState(null);
  const [hasNewPosts, setHasNewPosts] = useState(false);
  const [error, setError] = useState(null);
  const [likeStatus, setLikeStatus] = useState({});
  const [likeCount, setLikeCount] = useState({});
  const [isLiking, setIsLiking] = useState({});
  const [repostStatus, setRepostStatus] = useState({});
  const [repostCount, setRepostCount] = useState({});
  const [isReposting, setIsReposting] = useState({});
  const [repostInfo, setRepostInfo] = useState({});
  const [lostFoundClaims, setLostFoundClaims] = useState({});
  const [isClaiming, setIsClaiming] = useState({});
  const [claimStatus, setClaimStatus] = useState({});
  const [scrollGlow, setScrollGlow] = useState(0);
  const [comments, setComments] = useState({});
  const [commentInput, setCommentInput] = useState({});
  const [commentCount, setCommentCount] = useState({});
  const [isCommenting, setIsCommenting] = useState({});
  const [expandedComments, setExpandedComments] = useState({});
  const [supportClicks, setSupportClicks] = useState({});
  const [isSupporting, setIsSupporting] = useState({});
  const [supportStatus, setSupportStatus] = useState({});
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

  const handleProfileClick = useCallback((userId) => {
    if (!userId || !onViewPost) return;
    // Use the parent's navigation method to properly set targetUserId
    onViewPost({ type: 'profile', userId });
  }, [onViewPost]);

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

  const hydrateRepostMetadata = useCallback(async (postList = []) => {
    if (!Array.isArray(postList) || postList.length === 0) return;

    const statusTargets = postList.slice(0, 50);
    if (statusTargets.length === 0) return;

    try {
      const results = await Promise.allSettled(
        statusTargets.map((post) =>
          axios
            .get(`/posts/${post.id}/repost/status`)
            .then((res) => ({ id: post.id, reposted: !!res.data?.reposted }))
        )
      );

      if (!isMounted.current) return;

      const nextStatuses = {};
      results.forEach((result) => {
        if (result.status === 'fulfilled' && result.value) {
          nextStatuses[result.value.id] = result.value.reposted;
        }
      });

      if (Object.keys(nextStatuses).length) {
        setRepostStatus((prev) => ({ ...prev, ...nextStatuses }));
      }
    } catch (statusError) {
      console.warn('Failed to hydrate repost statuses', statusError);
    }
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
        hydrateRepostMetadata(processedPosts);
        
        // Load Lost & Found claims for Lost & Found posts
        processedPosts.forEach(post => {
          if (post.category === 'lost_found') {
            loadLostFoundClaims(post.id);
            loadClaimStatus(post.id);
          }
          // Load support data for Help & Support posts
          if (post.category === 'help') {
            loadSupportClicks(post.id);
            loadSupportStatus(post.id);
          }
        });
        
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
        hydrateRepostMetadata(processedPosts);
        
        // Load Lost & Found claims for Lost & Found posts
        processedPosts.forEach(post => {
          if (post.category === 'lost_found') {
            loadLostFoundClaims(post.id);
            loadClaimStatus(post.id);
          }
          // Load support data for Help & Support posts
          if (post.category === 'help') {
            loadSupportClicks(post.id);
            loadSupportStatus(post.id);
          }
        });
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
  
  // Scroll to top when posts change (on refresh or new posts) - REMOVED to prevent scroll on repost
  // useEffect(() => {
  //   if (posts.length > 0) {
  //     scrollToTop();
  //   }
  // }, [posts, scrollToTop]);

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

  // Real-time repost event listener
  useEffect(() => {
    const handleRepostEvent = (data) => {
      console.log('Repost event received:', data);
      if (!data || !data.original_post_id) return;
      
      const postId = data.original_post_id;
      
      // Update repost status for the post
      if (data.action === 'created') {
        console.log('Updating repost status for post', postId);
        setRepostStatus(prev => ({ ...prev, [postId]: true }));
        setRepostInfo(prev => ({
          ...prev,
          [postId]: {
            is_repost: true,
            reposted_by_name: data.reposted_by_name,
            reposted_by_id: data.reposted_by_user_id,
            original_post_id: data.original_post_id,
            created_at: data.created_at
          }
        }));
      } else if (data.action === 'deleted') {
        setRepostStatus(prev => ({ ...prev, [postId]: false }));
        setRepostInfo(prev => {
          const newInfo = { ...prev };
          delete newInfo[postId];
          return newInfo;
        });
      }
      
      // Update posts array to show/hide repost banner
      setPosts(prevPosts => 
        prevPosts.map(post => {
          if (post.id === postId) {
            if (data.action === 'created') {
              console.log('Adding repost banner to post', postId);
              return {
                ...post,
                is_repost: true,
                reposted_by_name: data.reposted_by_name,
                reposted_by_id: data.reposted_by_user_id
              };
            } else if (data.action === 'deleted') {
              console.log('Removing repost banner from post', postId);
              return {
                ...post,
                is_repost: false,
                reposted_by_name: null,
                reposted_by_id: null
              };
            }
          }
          return post;
        })
      );
    };

    // Register for repost events
    on('repost', handleRepostEvent);

    return () => {
      off('repost', handleRepostEvent);
    };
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

  const handleToggleRepost = useCallback(async (postId) => {
    if (!postId || isReposting[postId]) return;

    const previouslyReposted = repostStatus[postId] ?? false;

    setIsReposting((prev) => ({ ...prev, [postId]: true }));
    setRepostStatus((prev) => ({ ...prev, [postId]: !previouslyReposted }));

    try {
      if (previouslyReposted) {
        await axios.delete(`/posts/${postId}/repost`);
        if (!isMounted.current) return;
        setRepostStatus((prev) => ({ ...prev, [postId]: false }));
        showSuccess('Repost removed');
      } else {
        const { data } = await axios.post(`/posts/${postId}/repost`);
        if (!isMounted.current) return;
        setRepostStatus((prev) => ({ ...prev, [postId]: true }));
        showSuccess('Post reposted!');
      }
    } catch (repostError) {
      console.error('Failed to toggle repost', repostError);
      if (!isMounted.current) return;
      setRepostStatus((prev) => ({ ...prev, [postId]: previouslyReposted }));
      const errorMsg = repostError.response?.data?.error || 'Failed to repost';
      showError(errorMsg);
    } finally {
      if (!isMounted.current) return;
      setIsReposting((prev) => ({ ...prev, [postId]: false }));
    }
  }, [isReposting, repostStatus, showSuccess, showError]);

  // Lost & Found Claims functionality
  const loadLostFoundClaims = useCallback(async (postId) => {
    if (!postId) return;
    try {
      const { data } = await axios.get(`/posts/${postId}/lost-found-claims`);
      if (!isMounted.current) return;
      setLostFoundClaims(prev => ({ ...prev, [postId]: data }));
    } catch (error) {
      console.warn('Failed to load Lost & Found claims:', error);
    }
  }, []);

  const loadClaimStatus = useCallback(async (postId) => {
    if (!postId) return;
    try {
      const { data } = await axios.get(`/posts/${postId}/lost-found-claims/status`);
      if (!isMounted.current) return;
      setClaimStatus(prev => ({ ...prev, [postId]: data.user_claims }));
    } catch (error) {
      console.warn('Failed to load claim status:', error);
    }
  }, []);

  const handleToggleClaim = useCallback(async (postId, claimType) => {
    if (!postId || isClaiming[postId]) return;

    const userClaims = claimStatus[postId] || {};
    const hasClaim = userClaims[claimType]?.claimed;

    setIsClaiming(prev => ({ ...prev, [postId]: true }));

    try {
      if (hasClaim) {
        // Remove claim
        await axios.delete(`/posts/${postId}/lost-found-claims/${claimType}`);
        if (!isMounted.current) return;
        setClaimStatus(prev => ({
          ...prev,
          [postId]: {
            ...prev[postId],
            [claimType]: { claimed: false }
          }
        }));
        showSuccess(`${claimType === 'found' ? 'Found' : 'Lost'} claim removed`);
      } else {
        // Add claim
        await axios.post('/lost-found-claims', {
          post_id: postId,
          claim_type: claimType
        });
        if (!isMounted.current) return;
        setClaimStatus(prev => ({
          ...prev,
          [postId]: {
            ...prev[postId],
            [claimType]: { claimed: true }
          }
        }));
        showSuccess(`Marked as ${claimType === 'found' ? 'Found' : 'Lost'}!`);
      }

      // Reload claims for this post
      loadLostFoundClaims(postId);
    } catch (error) {
      console.error('Failed to toggle claim:', error);
      if (!isMounted.current) return;
      const errorMsg = error.response?.data?.error || 'Failed to update claim';
      showError(errorMsg);
    } finally {
      if (!isMounted.current) return;
      setIsClaiming(prev => ({ ...prev, [postId]: false }));
    }
  }, [isClaiming, claimStatus, showSuccess, showError, loadLostFoundClaims]);

  // Help & Support functionality
  const loadSupportClicks = useCallback(async (postId) => {
    if (!postId) return;
    try {
      const { data } = await axios.get(`/help-support/${postId}`);
      if (!isMounted.current) return;
      setSupportClicks(prev => ({ ...prev, [postId]: data }));
    } catch (error) {
      console.warn('Failed to load support clicks:', error);
    }
  }, []);

  const loadSupportStatus = useCallback(async (postId) => {
    if (!postId) return;
    try {
      const { data } = await axios.get(`/help-support/${postId}/status`);
      if (!isMounted.current) return;
      setSupportStatus(prev => ({ ...prev, [postId]: data.has_supported }));
    } catch (error) {
      console.warn('Failed to load support status:', error);
    }
  }, []);

  const handleToggleSupport = useCallback(async (postId) => {
    if (!postId || isSupporting[postId]) return;

    const previouslySupported = supportStatus[postId] ?? false;

    setIsSupporting(prev => ({ ...prev, [postId]: true }));

    try {
      if (previouslySupported) {
        // Remove support
        await axios.delete('/help-support', {
          data: { post_id: postId, user_id: user?.id }
        });
        if (!isMounted.current) return;
        setSupportStatus(prev => ({ ...prev, [postId]: false }));
        showSuccess('Support removed');
      } else {
        // Add support
        const { data } = await axios.post('/help-support', {
          post_id: postId,
          user_id: user?.id
        });
        if (!isMounted.current) return;
        setSupportStatus(prev => ({ ...prev, [postId]: true }));
        showSuccess(`You supported this post!`);
      }

      // Reload support clicks for this post
      loadSupportClicks(postId);
    } catch (error) {
      console.error('Failed to toggle support:', error);
      if (!isMounted.current) return;
      const errorMsg = error.response?.data?.error || 'Failed to update support';
      showError(errorMsg);
    } finally {
      if (!isMounted.current) return;
      setIsSupporting(prev => ({ ...prev, [postId]: false }));
    }
  }, [isSupporting, supportStatus, user, showSuccess, showError, loadSupportClicks]);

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
            {categories.map((cat) => (
              <CategoryButton
                key={cat.id}
                cat={cat}
                isActive={filter === cat.id}
                onClick={setFilter}
                variant="sidebar"
              />
            ))}
          </div>
        </div>
      </div>
      
      {/* Main Content */}
      <div className="flex-1 w-full max-w-4xl mx-auto px-4 py-4">
        {/* Image Modal */}
        <ImageModal selectedImage={selectedImage} setSelectedImage={setSelectedImage} />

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
            {categories.map((cat) => (
              <CategoryButton
                key={cat.id}
                cat={cat}
                isActive={filter === cat.id}
                onClick={setFilter}
                variant="chip"
              />
            ))}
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
                  aria-label="Retry loading posts"
                  title="Retry loading posts"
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
              aria-label="Reset search and category filters"
              title="Reset search and category filters"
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
                  {post.is_repost && post.reposted_by_name && (
                    <RepostBanner
                      repostedBy={post.reposters || post.reposted_by_name}
                      repostedById={post.reposters || post.reposted_by_id}
                      onRepostingUserClick={(userId) => {
                        // Navigate to the reposting user's profile
                        window.location.href = `/profile/${userId}`;
                      }}
                    />
                  )}
                  <PostHeader 
                    post={post} 
                    formatPostDate={formatPostDate}
                    variant="default"
                    currentUserId={user?.id}
                    onAuthorClick={handleProfileClick}
                  />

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

                  {/* Post Images */}
                  {post.images && post.images.length > 0 && (
                    <div className="relative w-full bg-gray-100">
                      {post.images.length === 1 ? (
                        // Single image - full width
                        <div
                          className="cursor-pointer"
                          style={{ height: '400px' }}
                          onClick={() => setSelectedImage({
                            imageUrl: post.images[0],
                            description: post.description || post.title || 'No description'
                          })}
                        >
                          <img
                            src={post.images[0]}
                            alt="Post"
                            loading="lazy"
                            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = `${import.meta.env.BASE_URL}image-unavailable.svg`; }}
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
                                  {post.category?.replace('_', ' ') || 'general'}
                                </span>
                                <span className="ml-auto text-xs text-gray-600">
                                  {formatPostDate(post.created_at)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        // Multiple images - grid layout
                        <div className="grid gap-1" style={{
                          gridTemplateColumns: post.images.length === 2 ? '1fr 1fr' : 
                                             post.images.length === 3 ? '2fr 1fr 1fr' : 
                                             post.images.length === 4 ? '1fr 1fr 1fr 1fr' : 
                                             'repeat(auto-fit, minmax(150px, 1fr))',
                          aspectRatio: post.images.length === 2 ? '16/9' : '4/3'
                        }}>
                          {post.images.map((image, index) => (
                            <div
                              key={index}
                              className={`relative overflow-hidden cursor-pointer ${
                                post.images.length === 3 && index === 0 ? 'row-span-2' : ''
                              }`}
                              onClick={() => setSelectedImage({
                                imageUrl: image,
                                description: post.description || post.title || 'No description'
                              })}
                            >
                              <img
                                src={image}
                                alt={`Post image ${index + 1}`}
                                loading="lazy"
                                className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = `${import.meta.env.BASE_URL}image-unavailable.svg`; }}
                              />
                              {index === 0 && post.images.length > 3 && (
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                  <div className="text-white text-center">
                                    <div className="text-3xl font-bold">+{post.images.length - 1}</div>
                                    <div className="text-sm">more images</div>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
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
                          aria-label={`View comments. ${currentCommentCount} comments`}
                          title={`View comments. ${currentCommentCount} comments`}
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
                        <motion.button
                          type="button"
                          onClick={() => handleToggleRepost(post.id)}
                          disabled={isReposting[post.id]}
                          className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed ${repostStatus[post.id] ? 'text-green-500' : 'text-gray-700 hover:text-green-500'}`}
                          whileTap={{ scale: 0.95 }}
                          aria-label={repostStatus[post.id] ? 'Remove repost' : 'Repost post'}
                          title={repostStatus[post.id] ? 'Remove repost' : 'Repost post'}
                        >
                          <motion.span
                            animate={repostStatus[post.id] ? { scale: [1, 1.2, 1], rotate: [0, 180, 360] } : { scale: 1, rotate: 0 }}
                            transition={{ duration: 0.4 }}
                            className={`p-1 rounded-full transition-shadow ${repostStatus[post.id] ? 'bg-green-100 text-green-500 shadow-[0_0_25px_rgba(34,197,94,0.45)]' : 'bg-white/70 text-gray-500 hover:shadow-[0_0_20px_rgba(34,197,94,0.35)]'}`}
                          >
                            <FiRepeat size={16} />
                          </motion.span>
                        </motion.button>

                        {/* Lost & Found Claim Buttons */}
                        {post.category === 'lost_found' && (
                          <>
                            {post.lost_found_type === 'lost' && (
                              <>
                                {/* Check if anyone has already claimed this item */}
                                {lostFoundClaims[post.id]?.claims?.found?.length > 0 ? (
                                  <div className="flex items-center space-x-2 px-3 py-1">
                                    <span className="text-xs text-gray-500">Already found by:</span>
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                      {lostFoundClaims[post.id].claims.found[0].user_name}
                                    </span>
                                  </div>
                                ) : claimStatus[post.id]?.found?.claimed ? (
                                  <motion.button
                                    type="button"
                                    onClick={() => handleToggleClaim(post.id, 'found')}
                                    disabled={isClaiming[post.id]}
                                    className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed text-blue-500`}
                                    whileTap={{ scale: 0.95 }}
                                    aria-label="Remove found claim"
                                    title="Remove found claim"
                                  >
                                    <motion.span
                                      animate={{ scale: [1, 1.2, 1] }}
                                      transition={{ duration: 0.3 }}
                                      className="p-1 rounded-full transition-shadow bg-blue-100 text-blue-500 shadow-[0_0_25px_rgba(59,130,246,0.45)]"
                                    >
                                      <FiCheckCircle size={16} />
                                    </motion.span>
                                    <span className="text-xs">Found</span>
                                  </motion.button>
                                ) : (
                                  <motion.button
                                    type="button"
                                    onClick={() => handleToggleClaim(post.id, 'found')}
                                    disabled={isClaiming[post.id]}
                                    className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed text-gray-700 hover:text-blue-500`}
                                    whileTap={{ scale: 0.95 }}
                                    aria-label="Mark as found"
                                    title="Mark this item as found"
                                  >
                                    <motion.span
                                      animate={{ scale: 1 }}
                                      transition={{ duration: 0.3 }}
                                      className="p-1 rounded-full transition-shadow bg-white/70 text-gray-500 hover:shadow-[0_0_20px_rgba(59,130,246,0.35)]"
                                    >
                                      <FiCheckCircle size={16} />
                                    </motion.span>
                                    <span className="text-xs">Found</span>
                                  </motion.button>
                                )}
                              </>
                            )}

                            {post.lost_found_type === 'found' && (
                              <>
                                {/* Check if anyone has already claimed this item */}
                                {lostFoundClaims[post.id]?.claims?.lost?.length > 0 ? (
                                  <div className="flex items-center space-x-2 px-3 py-1">
                                    <span className="text-xs text-gray-500">Already claimed by:</span>
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                                      {lostFoundClaims[post.id].claims.lost[0].user_name}
                                    </span>
                                  </div>
                                ) : claimStatus[post.id]?.lost?.claimed ? (
                                  <motion.button
                                    type="button"
                                    onClick={() => handleToggleClaim(post.id, 'lost')}
                                    disabled={isClaiming[post.id]}
                                    className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed text-orange-500`}
                                    whileTap={{ scale: 0.95 }}
                                    aria-label="Remove lost claim"
                                    title="Remove lost claim"
                                  >
                                    <motion.span
                                      animate={{ scale: [1, 1.2, 1] }}
                                      transition={{ duration: 0.3 }}
                                      className="p-1 rounded-full transition-shadow bg-orange-100 text-orange-500 shadow-[0_0_25px_rgba(251,146,60,0.45)]"
                                    >
                                      <FiAlertCircle size={16} />
                                    </motion.span>
                                    <span className="text-xs">Lost</span>
                                  </motion.button>
                                ) : (
                                  <motion.button
                                    type="button"
                                    onClick={() => handleToggleClaim(post.id, 'lost')}
                                    disabled={isClaiming[post.id]}
                                    className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed text-gray-700 hover:text-orange-500`}
                                    whileTap={{ scale: 0.95 }}
                                    aria-label="Mark as lost"
                                    title="Mark this item as lost"
                                  >
                                    <motion.span
                                      animate={{ scale: 1 }}
                                      transition={{ duration: 0.3 }}
                                      className="p-1 rounded-full transition-shadow bg-white/70 text-gray-500 hover:shadow-[0_0_20px_rgba(251,146,60,0.35)]"
                                    >
                                      <FiAlertCircle size={16} />
                                    </motion.span>
                                    <span className="text-xs">Lost</span>
                                  </motion.button>
                                )}
                              </>
                            )}
                          </>
                        )}

                        {/* Help & Support Button */}
                        {post.category === 'help' && (
                          <>
                            {/* Check if current user has supported this post first */}
                            {supportStatus[post.id] ? (
                              <motion.button
                                type="button"
                                onClick={() => handleToggleSupport(post.id)}
                                disabled={isSupporting[post.id]}
                                className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed text-rose-500`}
                                whileTap={{ scale: 0.95 }}
                                aria-label="Remove support"
                                title="Remove support"
                              >
                                <motion.span
                                  animate={{ scale: [1, 1.2, 1] }}
                                  transition={{ duration: 0.3 }}
                                  className="p-1 rounded-full transition-shadow bg-rose-100 text-rose-500 shadow-[0_0_25px_rgba(244,114,182,0.45)]"
                                >
                                  <FiLifeBuoy size={16} />
                                </motion.span>
                                <span className="text-xs">Support</span>
                              </motion.button>
                            ) : supportClicks[post.id]?.clicks?.length > 0 ? (
                              <div className="flex items-center space-x-2 px-3 py-1">
                                <span className="text-xs text-gray-500">Already supported by:</span>
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
                                  {supportClicks[post.id].clicks[0].user_name || 'Unknown User'}
                                </span>
                              </div>
                            ) : (
                              <motion.button
                                type="button"
                                onClick={() => handleToggleSupport(post.id)}
                                disabled={isSupporting[post.id]}
                                className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed text-gray-700 hover:text-rose-500`}
                                whileTap={{ scale: 0.95 }}
                                aria-label="Support this post"
                                title="Support this help & support post"
                              >
                                <motion.span
                                  animate={{ scale: 1 }}
                                  transition={{ duration: 0.3 }}
                                  className="p-1 rounded-full transition-shadow bg-white/70 text-gray-500 hover:shadow-[0_0_20px_rgba(244,114,182,0.35)]"
                                >
                                  <FiLifeBuoy size={16} />
                                </motion.span>
                                <span className="text-xs">Support</span>
                              </motion.button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Lost & Found Claims Display */}
                    {post.category === 'lost_found' && lostFoundClaims[post.id] && (
                      <div className="px-3 pb-2">
                        {lostFoundClaims[post.id].claims.found.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 mb-1">
                            <span className="text-xs text-gray-500">Found by:</span>
                            {lostFoundClaims[post.id].claims.found.map((claim, index) => (
                              <span 
                                key={claim.id}
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                              >
                                {claim.user_name}
                              </span>
                            ))}
                          </div>
                        )}
                        {lostFoundClaims[post.id].claims.lost.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-xs text-gray-500">Claimed by:</span>
                            {lostFoundClaims[post.id].claims.lost.map((claim, index) => (
                              <span 
                                key={claim.id}
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800"
                              >
                                {claim.user_name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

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

      {/* Right Sidebar Widget - Premium Tabbed Interface */}
      <aside className="hidden xl:block w-80 pr-6 py-6">
        <div className="sticky top-24 space-y-4">
          {/* Main Card - Premium Design */}
          <div className="bg-gradient-to-br from-white/98 via-white/95 to-gray-50/90 backdrop-blur-2xl rounded-3xl shadow-[0_25px_50px_rgba(15,23,42,0.15)] border border-white/90 overflow-hidden flex flex-col h-[550px] group hover:shadow-[0_30px_60px_rgba(15,23,42,0.2)] transition-all duration-300">
            {/* Decorative Top Border */}
            <div className="h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

            {/* Tab Navigation - Premium */}
            <div className="flex gap-2 p-2 bg-gradient-to-r from-gray-50/60 via-white/40 to-gray-50/60 border-b border-gray-200/40 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setSidebarTab('events')}
                className={`flex-1 px-4 py-3 rounded-2xl text-sm font-bold transition-all duration-300 flex items-center justify-center gap-2 relative overflow-hidden group/btn ${
                  sidebarTab === 'events'
                    ? 'bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 text-white shadow-xl shadow-blue-500/40 scale-105'
                    : 'text-gray-700 hover:text-gray-900 hover:bg-white/60 backdrop-blur-sm'
                }`}
              >
                <div className={`absolute inset-0 bg-gradient-to-r from-blue-400 to-blue-600 opacity-0 group-hover/btn:opacity-20 transition-opacity duration-300 ${sidebarTab === 'events' ? 'opacity-20' : ''}`}></div>
                <FiCalendar size={20} className="relative z-10" />
                <span className="relative z-10 font-bold">Events</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('highlights')}
                className={`flex-1 px-4 py-3 rounded-2xl text-sm font-bold transition-all duration-300 flex items-center justify-center gap-2 relative overflow-hidden group/btn ${
                  sidebarTab === 'highlights'
                    ? 'bg-gradient-to-r from-red-500 via-pink-600 to-rose-700 text-white shadow-xl shadow-red-500/40 scale-105'
                    : 'text-gray-700 hover:text-gray-900 hover:bg-white/60 backdrop-blur-sm'
                }`}
              >
                <div className={`absolute inset-0 bg-gradient-to-r from-red-400 to-pink-600 opacity-0 group-hover/btn:opacity-20 transition-opacity duration-300 ${sidebarTab === 'highlights' ? 'opacity-20' : ''}`}></div>
                <FiTrendingUp size={20} className="relative z-10" />
                <span className="relative z-10 font-bold">Highlights</span>
              </button>
            </div>

            {/* Tab Content - Premium Enhanced */}
            <div className="flex-1 min-h-0 p-5 overflow-hidden flex flex-col">
              {/* Events Tab */}
              {sidebarTab === 'events' && (
                <div className="flex flex-col h-full animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="text-xl font-black text-gray-900 bg-gradient-to-r from-blue-600 to-blue-700 bg-clip-text text-transparent">Upcoming Events</h3>
                      <p className="text-xs text-gray-500 mt-2 font-medium">Stay updated with campus events</p>
                    </div>
                    {sidebarLoading.events && (
                      <div className="relative w-6 h-6">
                        <FiRefreshCw className="animate-spin text-blue-500" size={20} />
                      </div>
                    )}
                  </div>
                  {sidebarError ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-3">
                          <FiAlertCircle className="text-red-600" size={24} />
                        </div>
                        <p className="text-sm text-red-600 font-semibold">{sidebarError}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 overflow-y-auto pr-2 flex-1 scrollbar-thin scrollbar-thumb-blue-300 scrollbar-track-transparent">
                      {events.length === 0 && !sidebarLoading.events ? (
                        <div className="flex flex-col items-center justify-center h-full text-center">
                          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-100 to-blue-50 flex items-center justify-center mb-4">
                            <FiCalendar className="text-blue-400" size={32} />
                          </div>
                          <p className="text-sm text-gray-700 font-bold">No events scheduled</p>
                          <p className="text-xs text-gray-500 mt-2">Check back soon for exciting campus events!</p>
                        </div>
                      ) : (
                        events.map((event, idx) => (
                          <div 
                            key={event.id} 
                            className="p-4 rounded-2xl border-2 border-blue-100 bg-gradient-to-br from-blue-50/60 via-blue-50/30 to-white hover:border-blue-400 hover:shadow-lg hover:shadow-blue-200/60 transition-all duration-300 cursor-pointer hover:scale-105 hover:-translate-y-1 relative overflow-hidden"
                            style={{ animationDelay: `${idx * 50}ms` }}
                          >
                            {/* Animated Background Gradient */}
                            <div className="absolute inset-0 bg-gradient-to-r from-blue-400/0 via-blue-400/5 to-blue-400/0 opacity-0 hover:opacity-100 transition-opacity duration-300"></div>
                            
                            <div className="flex items-start gap-3 relative z-10">
                              <span className="text-3xl hover:scale-125 hover:rotate-12 transition-all duration-300 block">{event.icon || '📌'}</span>
                              <div className="flex-1 min-w-0">
                                <h4 className="text-sm font-bold text-gray-900 line-clamp-2 hover:text-blue-700 transition duration-200">{event.title}</h4>
                                <div className="flex items-center gap-2 mt-3 text-xs text-gray-600 hover:text-gray-700 transition">
                                  <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center">
                                    <FiClock size={12} className="text-blue-600" />
                                  </div>
                                  <span className="font-medium">{formatEventDate(event.event_date)}</span>
                                </div>
                                {event.location && (
                                  <div className="flex items-center gap-2 mt-2 text-xs text-gray-600 hover:text-gray-700 transition">
                                    <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center">
                                      <FiMapPin size={12} className="text-blue-600" />
                                    </div>
                                    <span className="line-clamp-1 font-medium">{event.location}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Highlights Tab */}
              {sidebarTab === 'highlights' && (
                <div className="flex flex-col h-full animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="text-xl font-black text-gray-900 bg-gradient-to-r from-red-600 to-pink-700 bg-clip-text text-transparent">Trending Highlights</h3>
                      <p className="text-xs text-gray-500 mt-2 font-medium">Most liked and discussed posts</p>
                    </div>
                    {sidebarLoading.trending && (
                      <div className="relative w-6 h-6">
                        <FiRefreshCw className="animate-spin text-red-500" size={20} />
                      </div>
                    )}
                  </div>
                  {sidebarError ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-3">
                          <FiAlertCircle className="text-red-600" size={24} />
                        </div>
                        <p className="text-sm text-red-600 font-semibold">{sidebarError}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 overflow-y-auto pr-2 flex-1 scrollbar-thin scrollbar-thumb-red-300 scrollbar-track-transparent">
                      {trendingPosts.length === 0 && !sidebarLoading.trending ? (
                        <div className="flex flex-col items-center justify-center h-full text-center">
                          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-red-100 to-pink-50 flex items-center justify-center mb-4">
                            <FiTrendingUp className="text-red-400" size={32} />
                          </div>
                          <p className="text-sm text-gray-700 font-bold">No trending posts yet</p>
                          <p className="text-xs text-gray-500 mt-2">Be the first to create something amazing!</p>
                        </div>
                      ) : (
                        trendingPosts.map((post, idx) => (
                          <button
                            key={post.id}
                            type="button"
                            className="w-full text-left p-4 rounded-2xl border-2 border-red-100 bg-gradient-to-br from-red-50/60 via-pink-50/30 to-white hover:border-red-400 hover:shadow-lg hover:shadow-red-200/60 transition-all duration-300 hover:scale-105 hover:-translate-y-1 relative overflow-hidden text-left"
                            onClick={() => handleOpenTrendingPost(post.id)}
                            aria-label={`View trending post by ${post.author_name || 'Anonymous'}`}
                            title={`View trending post by ${post.author_name || 'Anonymous'}`}
                            style={{ animationDelay: `${idx * 50}ms` }}
                          >
                            {/* Animated Background Gradient */}
                            <div className="absolute inset-0 bg-gradient-to-r from-red-400/0 via-red-400/5 to-red-400/0 opacity-0 hover:opacity-100 transition-opacity duration-300"></div>

                            <div className="flex gap-3 relative z-10">
                              <div 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleProfileClick(post.author_id);
                                }}
                                className="cursor-pointer"
                                title={`View ${post.author_name || 'User'}'s profile`}
                                aria-label={`View ${post.author_name || 'User'}'s profile`}
                              >
                                <Avatar 
                                  user={{
                                    name: post.author_name,
                                    displayName: post.author_name,
                                    avatar: post.author_avatar
                                  }}
                                  size="md"
                                  className="w-14 h-14 shadow-lg shadow-red-500/40 hover:scale-125 hover:shadow-xl hover:shadow-red-500/50 transition-all duration-300"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-gray-900 line-clamp-2 hover:text-red-700 transition duration-200">
                                  {truncateWords(post.title || post.description || 'Untitled', 16)}
                                </p>
                                <p className="text-xs text-gray-600 mt-1 line-clamp-1 font-medium hover:text-gray-700 transition">{post.author_name || 'Anonymous'}</p>
                                <div className="mt-3 flex items-center gap-2 text-xs">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-red-100 to-red-50 text-red-700 font-bold border border-red-200/50 hover:border-red-300 hover:shadow-sm transition-all">
                                    <FiHeart size={13} className="fill-current" />
                                    <span>{post.likes_count ?? 0}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-blue-100 to-blue-50 text-blue-700 font-bold border border-blue-200/50 hover:border-blue-300 hover:shadow-sm transition-all">
                                    <FiMessageCircle size={13} />
                                    <span>{post.comments_count ?? 0}</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}