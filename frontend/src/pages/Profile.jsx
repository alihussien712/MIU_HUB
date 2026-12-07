import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import axios from '../api/api';
import { getFullImageUrl as resolveImageUrl } from '../utils/helpers';
import { useToast } from '../components/Toast/Toast';
import {
  FiClock,
  FiMapPin,
  FiMessageCircle,
  FiHeart,
  FiMoreHorizontal,
  FiUser,
  FiPhone,
  FiBook,
  FiCalendar,
  FiAtSign,
  FiEdit2,
  FiTrash2,
  FiCheck,
  FiX,
  FiAlertTriangle,
  FiInfo,
  FiArrowRight,
  FiRefreshCcw,
  FiUserPlus,
  FiCamera,
  FiUpload,
  FiCrop,
  FiSquare,
  FiCircle,
  FiRepeat,
  FiUsers
} from 'react-icons/fi';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { motion } from 'framer-motion';
import ImageModal from '../components/ImageModal';
import PostHeader from '../components/PostHeader';
import RepostBanner from '../components/RepostBanner';
import { Users } from 'lucide-react';
import Cropper from 'react-easy-crop';

const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const createImageElement = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.crossOrigin = 'anonymous';
    image.src = src;
  });

// Helper function to format comment timestamps (matching Home page)
const formatCommentTimestamp = (timestamp) => {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diff = now - date;
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) {
    return `${days}d ago`;
  } else if (hours > 0) {
    return `${hours}h ago`;
  } else if (minutes > 0) {
    return `${minutes}m ago`;
  } else {
    return 'just now';
  }
};

const getCroppedImageBlob = async (imageSrc, pixelCrop, cropShape = 'round') => {
  if (!pixelCrop) {
    throw new Error('Missing crop configuration.');
  }

  const image = await createImageElement(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  const size = Math.max(pixelCrop.width, pixelCrop.height);
  canvas.width = size;
  canvas.height = size;

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    size,
    size
  );

  if (cropShape === 'round') {
    const maskedCanvas = document.createElement('canvas');
    maskedCanvas.width = size;
    maskedCanvas.height = size;
    const maskedCtx = maskedCanvas.getContext('2d');
    maskedCtx.clearRect(0, 0, size, size);
    maskedCtx.save();
    maskedCtx.beginPath();
    maskedCtx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    maskedCtx.closePath();
    maskedCtx.clip();
    maskedCtx.drawImage(canvas, 0, 0);
    maskedCtx.restore();

    return new Promise((resolve, reject) => {
      maskedCanvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to process cropped image.'));
          return;
        }
        resolve(blob);
      }, 'image/png', 0.95);
    });
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to process cropped image.'));
        return;
      }
      resolve(blob);
    }, 'image/png', 0.92);
  });
};

const fetchImageAsDataUrl = async (url) => {
  const response = await fetch(url, { mode: 'cors' });
  if (!response.ok) {
    throw new Error('Failed to fetch image for editing.');
  }
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/**
 * Format post timestamp for display
 * 
 * Converts a Unix timestamp to a human-readable format showing relative time.
 * Displays "Today", "Yesterday", or formatted date with time.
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
    return <><FiClock className="mr-1 inline" size={12} /><span>Today at {timeStr}</span></>;
  } else if (postDate.toDateString() === yesterday) {
    return <><FiClock className="mr-1 inline" size={12} /><span>Yesterday at {timeStr}</span></>;
  } else {
    const dateStr = postDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return <><FiClock className="mr-1 inline" size={12} /><span>{dateStr} at {timeStr}</span></>;
  }
};

/**
 * Get full image URL for backend images
 * 
 * Converts relative image paths to absolute URLs pointing to the backend server.
 * Handles various input formats and ensures proper URL construction.
 * 
 * @param {string} imagePath - Relative or absolute image path
 * @returns {string} Full URL to the image
 */
// One shared resolver (utils/helpers.js, base URL from VITE_FILES_URL) - never hardcode a host here.
const getFullImageUrl = (imagePath) => resolveImageUrl(imagePath);

const getPostIdentifier = (post) => post?.id ?? post?._id ?? post?.post_id;

const MS_IN_DAY = 24 * 60 * 60 * 1000;

const formatConnectionRelative = (dateStr) => {
  if (!dateStr) return 'Recently connected';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return 'Recently connected';
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff < MS_IN_DAY) return 'Today';
  if (diff < MS_IN_DAY * 7) return `${Math.max(1, Math.floor(diff / MS_IN_DAY))}d ago`;
  if (diff < MS_IN_DAY * 30) return `${Math.max(1, Math.floor(diff / (MS_IN_DAY * 7)))}w ago`;
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

const isWithinLastDays = (dateStr, days = 30) => {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return false;
  return (Date.now() - date.getTime()) <= days * MS_IN_DAY;
};

const buildInitials = (name, email) => {
  if (name) {
    const parts = name.trim().split(/\s+/).slice(0, 2);
    return parts.map(part => part.charAt(0).toUpperCase()).join('') || 'U';
  }
  if (email) {
    return email.charAt(0).toUpperCase();
  }
  return 'U';
};

/**
 * Profile Page Component
 * 
 * Displays user profile with their posts and filtering options.
 * Features post loading, category filtering, image modal, and error handling.
 * Shows user's own posts with interactive elements.
 * 
 * @param {Object} props - Component props
 * @param {Object} props.user - Current user object
 * @param {Function} props.setPage - Function to navigate between pages
 * @returns {JSX.Element} Profile page component
 */
export default function Profile({ user, setPage, targetUserId }) {
  const [profileDetails, setProfileDetails] = useState(null);
  const [profileMetaLoading, setProfileMetaLoading] = useState(true);
  const [profileMetaError, setProfileMetaError] = useState(null);
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [activeField, setActiveField] = useState(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    bio: '',
    major: '',
    year: '',
    phone: '',
    location: ''
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [fieldInFlight, setFieldInFlight] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  // Get the user ID to display - either target user or current user
  const displayUserId = targetUserId || user?.id;
  const isOwnProfile = !targetUserId || targetUserId === user?.id;
  const [showEditPanel, setShowEditPanel] = useState(false);
  const isMounted = useRef(true);
  const feedbackTimer = useRef(null);
  const editPanelRef = useRef(null);
  const avatarFileInputRef = useRef(null);
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false);
  const [avatarTempUrl, setAvatarTempUrl] = useState(null);
  const [avatarCrop, setAvatarCrop] = useState({ x: 0, y: 0 });
  const [avatarZoom, setAvatarZoom] = useState(1);
  const [avatarCroppedAreaPixels, setAvatarCroppedAreaPixels] = useState(null);
  const [avatarTargetShape, setAvatarTargetShape] = useState('round');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState(null);
  const [friendshipStatus, setFriendshipStatus] = useState(null);
  const [friendshipLoading, setFriendshipLoading] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);
  
  // Randomly select one of the no posts images
  const noPostsImages = ['/no.posts.png', '/noo.posts.png'];
  const randomNoPostsImage = noPostsImages[Math.floor(Math.random() * noPostsImages.length)];
  const fieldLabels = {
    displayName: 'Username',
    bio: 'Bio',
    major: 'Major',
    year: 'Year',
    phone: 'Phone number',
    location: 'Location'
  };

  const hydrateEditForm = useCallback(() => {
    if (!user) return;

    setEditForm({
      displayName:
        profileDetails?.display_name ||
        profileDetails?.displayName ||
        user.displayName ||
        '',
      bio: profileDetails?.bio || '',
      major: profileDetails?.major || '',
      year: profileDetails?.year || '',
      phone: profileDetails?.phone || '',
      location: profileDetails?.location || ''
    });
  }, [profileDetails, user]);

  useEffect(() => {
    hydrateEditForm();
  }, [hydrateEditForm]);

  useEffect(() => {
    return () => {
      if (feedbackTimer.current) {
        clearTimeout(feedbackTimer.current);
      }
    };
  }, []);

  const categories = [
    { id: 'all', name: 'All Posts' },
    { id: 'lost_found', name: 'Lost & Found' },
    { id: 'exchange', name: 'Exchange' },
    { id: 'announcement', name: 'Announcements' },
    { id: 'help', name: 'Help & Support' }
  ];

  const loadProfileDetails = useCallback(async () => {
    if (!displayUserId) {
      setProfileDetails(user);
      setProfileMetaLoading(false);
      return;
    }

    setProfileMetaLoading(true);
    try {
      const res = await axios.get(`/profile/${displayUserId}`);
      if (isMounted.current) {
        setProfileDetails(res.data);
        setProfileMetaError(null);
      }
    } catch (error) {
      console.error('Failed to load profile details:', error);
      if (isMounted.current) {
        setProfileDetails(null);
        setProfileMetaError('User not found or unable to load profile.');
      }
    } finally {
      if (isMounted.current) setProfileMetaLoading(false);
    }
  }, [displayUserId, user]);

  const showFeedback = (message, type = 'success') => {
    setActionFeedback({ message, type });
    if (feedbackTimer.current) {
      clearTimeout(feedbackTimer.current);
    }
    feedbackTimer.current = setTimeout(() => {
      setActionFeedback(null);
    }, 3000);
  };

  const updateLocalProfile = (field, value) => {
    setProfileDetails(prev => {
      if (!prev) return prev;
      const next = { ...prev };

      if (field === 'displayName') {
        next.display_name = value;
        next.displayName = value;
      } else {
        next[field] = value;
      }

      return next;
    });

    setEditForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const persistProfileField = async (field, value, successMessage) => {
    const payloadKey = field === 'displayName' ? 'displayName' : field;
    setSavingProfile(true);
    setFieldInFlight(field);

    try {
      await axios.put('/profile', { [payloadKey]: value });
      updateLocalProfile(field, value);
      showFeedback(successMessage, 'success');
    } catch (err) {
      console.error('Failed to update profile field:', field, err);
      showFeedback(`Unable to update ${fieldLabels[field]}.`, 'error');
      throw err;
    } finally {
      if (isMounted.current) {
        setSavingProfile(false);
        setFieldInFlight(null);
      }
    }
  };

  useEffect(() => {
    if (showEditPanel && editPanelRef.current) {
      editPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [showEditPanel]);

  const closeEditPanel = () => {
    setShowEditPanel(false);
    setActiveField(null);
    setIsEditingProfile(false);
  };

  const handleEditButtonClick = () => {
    if (showEditPanel) {
      closeEditPanel();
    } else {
      setShowEditPanel(true);
    }
  };

  const handleStartEdit = (field) => {
    if (!showEditPanel) setShowEditPanel(true);
    setActiveField(field);
    setIsEditingProfile(true);
  };

  const handleFieldChange = (field, value) => {
    // Validation for specific fields
    if (field === 'year') {
      // Only allow numbers, max 4 digits
      const numericValue = value.replace(/\D/g, '').slice(0, 4);
      setEditForm(prev => ({ ...prev, [field]: numericValue }));
    } else if (field === 'phone') {
      // Only allow numbers
      const numericValue = value.replace(/\D/g, '');
      setEditForm(prev => ({ ...prev, [field]: numericValue }));
    } else {
      setEditForm(prev => ({ ...prev, [field]: value }));
    }
  };

  const getAvatarInitials = () => buildInitials(profileName, profileEmail);

  const getAvatarUrl = () => {
    const avatarPath = profileDetails?.avatar || user?.avatar;
    if (!avatarPath) {
      return null;
    }
    return getFullImageUrl(avatarPath);
  };

  const resetAvatarState = useCallback(() => {
    setAvatarEditorOpen(false);
    setAvatarTempUrl(null);
    setAvatarCrop({ x: 0, y: 0 });
    setAvatarZoom(1);
    setAvatarCroppedAreaPixels(null);
    setAvatarTargetShape('round');
    setAvatarUploading(false);
    if (avatarFileInputRef.current) {
      avatarFileInputRef.current.value = '';
    }
  }, []);

  const closeAvatarEditor = useCallback(() => {
    resetAvatarState();
  }, [resetAvatarState]);

  const handleAvatarSelectFile = useCallback((event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Please select a JPG, PNG, GIF, or WEBP image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      setAvatarError('Image is too large. Please choose a file under 5MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAvatarTempUrl(reader.result);
      setAvatarEditorOpen(true);
      setAvatarCrop({ x: 0, y: 0 });
      setAvatarZoom(1);
      setAvatarCroppedAreaPixels(null);
      setAvatarTargetShape('round');
      setAvatarError(null);
    };
    reader.onerror = () => {
      setAvatarError('Could not read the selected image. Please try again.');
    };
    reader.readAsDataURL(file);
  }, []);

  const openAvatarFileDialog = useCallback(() => {
    if (avatarFileInputRef.current) {
      avatarFileInputRef.current.click();
    }
  }, []);

  const openAvatarForReCrop = useCallback(async () => {
    const currentAvatarPath = profileDetails?.avatar || user?.avatar;
    if (!currentAvatarPath) {
      openAvatarFileDialog();
      return;
    }

    try {
      setAvatarError(null);
      setAvatarCrop({ x: 0, y: 0 });
      setAvatarZoom(1);
      setAvatarCroppedAreaPixels(null);
      setAvatarTargetShape('round');

      const currentUrl = getFullImageUrl(currentAvatarPath);
      const dataUrl = await fetchImageAsDataUrl(currentUrl);
      setAvatarTempUrl(dataUrl);
      setAvatarEditorOpen(true);
    } catch (err) {
      console.error('Failed to prepare avatar for cropping:', err);
      setAvatarError('Could not prepare the existing picture for cropping. Please upload a new image.');
    }
  }, [profileDetails?.avatar, user?.avatar, openAvatarFileDialog]);

  const onAvatarCropComplete = useCallback((_, croppedAreaPixels) => {
    setAvatarCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const uploadCroppedAvatar = useCallback(async () => {
    if (!avatarTempUrl || !avatarCroppedAreaPixels) {
      setAvatarError('Please crop the image before saving.');
      return;
    }

    if (!user?.id) {
      setAvatarError('You must be logged in to update your profile picture.');
      return;
    }

    try {
      setAvatarUploading(true);
      setAvatarError(null);

      const blob = await getCroppedImageBlob(avatarTempUrl, avatarCroppedAreaPixels, avatarTargetShape);
      const formData = new FormData();
      formData.append('avatar', blob, 'avatar.png');

      const response = await axios.post(`/profile/${user.id}/avatar`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      const avatarUrl = response.data?.avatarUrl;
      if (!avatarUrl) {
        throw new Error('Unexpected response from server.');
      }

      setProfileDetails((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          avatar: avatarUrl
        };
      });

      if (user) {
        const updatedUser = { ...user, avatar: avatarUrl };
        localStorage.setItem('miu_user', JSON.stringify(updatedUser));
      }

      showFeedback('Profile picture updated', 'success');
      resetAvatarState();
    } catch (err) {
      console.error('Failed to upload avatar:', err);
      setAvatarError(err?.response?.data?.error || err.message || 'Unable to upload the image.');
    } finally {
      setAvatarUploading(false);
    }
  }, [avatarTempUrl, avatarCroppedAreaPixels, avatarTargetShape, resetAvatarState, showFeedback, user]);

  const handleCancelEdit = () => {
    setActiveField(null);
    setIsEditingProfile(false);
    hydrateEditForm();
  };

  const handleSubmitField = async (field) => {
    const value = editForm[field] ?? '';
    try {
      await persistProfileField(field, value, `${fieldLabels[field]} updated`);
      setActiveField(null);
      setIsEditingProfile(false);
    } catch (err) {
      // errors handled inside persistProfileField
    }
  };

  const handleClearField = async (field) => {
    if (typeof window !== 'undefined') {
      const confirmed = window.confirm(`Clear ${fieldLabels[field]}?`);
      if (!confirmed) return;
    }
    try {
      await persistProfileField(field, '', `${fieldLabels[field]} cleared`);
    } catch (err) {
      // handled in persistProfileField
    }
  };

  // Move hydration functions before loadPosts to fix hoisting issue
  const hydrateLikeMetadata = useCallback(async (postList = []) => {
    if (!postList.length) return;
    
    const counts = {};
    
    // Optimized: Process counts in single loop
    for (const post of postList) {
      counts[post.id] = typeof post.likes_count === 'number'
        ? post.likes_count
        : typeof post.like_count === 'number'
          ? post.like_count
          : 0;
    }
    
    setLikeCount((prev) => ({ ...prev, ...counts }));
    
    // Optimized: Batch API calls with reduced payload
    try {
      const results = await Promise.allSettled(
        postList.map((post) =>
          axios
            .get('/likes/status', { params: { post_id: post.id } })
            .then((res) => ({ id: post.id, liked: !!res.data?.liked }))
            .catch(() => ({ id: post.id, liked: false })) // Graceful fallback
        )
      );
      
      const nextStatuses = {};
      for (const result of results) {
        if (result.status === 'fulfilled') {
          nextStatuses[result.value.id] = result.value.liked;
        }
      }
      
      setLikeStatus((prev) => ({ ...prev, ...nextStatuses }));
    } catch (statusError) {
      console.warn('Failed to hydrate like statuses', statusError);
    }
  }, []);

  const hydrateCommentMetadata = useCallback((postList = []) => {
    const counts = {};
    for (const post of postList) {
      counts[post.id] = typeof post.comments_count === 'number'
        ? post.comments_count
        : typeof post.comment_count === 'number'
          ? post.comment_count
          : 0;
    }
    setCommentCount((prev) => ({ ...prev, ...counts }));
  }, []);

  const hydrateRepostMetadata = useCallback(async (postList = []) => {
    try {
      const results = await Promise.allSettled(
        postList.map((post) =>
          axios
            .get(`/posts/${post.id}/repost/status`)
            .then((res) => ({ id: post.id, reposted: !!res.data?.reposted }))
        )
      );
      
      const nextStatuses = {};
      for (const result of results) {
        if (result.status === 'fulfilled') {
          nextStatuses[result.value.id] = result.value.reposted;
        }
      }
      
      setRepostStatus((prev) => ({ ...prev, ...nextStatuses }));
    } catch (statusError) {
      console.warn('Failed to hydrate repost statuses', statusError);
    }
  }, []);

	  const loadPosts = useCallback(async () => {
	    try {
	      setIsLoading(true);
	      
	      const userId = displayUserId;
	      
	      if (!userId) {
	        throw new Error('User ID is not available');
	      }
	      
	      // Fetch both original posts and reposts in parallel
	      const [originalPostsResponse, repostsResponse] = await Promise.allSettled([
	        // Fetch user's original posts
	        (async () => {
	          try {
	            const response = await axios.get(`/posts?authorId=${userId}`);
	            return Array.isArray(response.data) ? response.data : response.data.posts || [];
	          } catch (e) {
	            // Fallback: fetch all posts and filter
	            const response = await axios.get('/posts');
	            const allPosts = Array.isArray(response.data) ? response.data : response.data.posts || [];
	            return allPosts.filter(post => {
	              const postAuthorId = post.author_id || post.userId || post.user_id || post.author?._id || post.author?.id;
	              return postAuthorId && postAuthorId.toString() === userId.toString();
	            });
	          }
	        })(),
	        
	        // Fetch user's reposts
	        (async () => {
	          try {
	            const response = await axios.get(`/users/${userId}/reposts`);
	            return Array.isArray(response.data?.reposts) ? response.data.reposts : [];
	          } catch (e) {
	            console.error('Failed to fetch reposts:', e);
	            return [];
	          }
	        })()
	      ]);
	      
	      // Extract data from settled promises
	      const originalPosts = originalPostsResponse.status === 'fulfilled' ? originalPostsResponse.value : [];
	      const reposts = repostsResponse.status === 'fulfilled' ? repostsResponse.value : [];
	      
	      if (!isMounted.current) return;
	      
	      // Process original posts
	      const processedOriginalPosts = originalPosts
	        .filter(p => p && (
	          (p.author_id && p.author_id.toString() === userId.toString()) ||
	          (p.userId && p.userId.toString() === userId.toString()) ||
	          (p.user_id && p.user_id.toString() === userId.toString())
	        ))
	        .map(p => ({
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
	              })(),
	          is_repost: false
	        }));
	      
	      // Process reposts (they already have is_repost: true from backend)
	      const processedReposts = reposts.map(p => ({
	        ...p,
	        images: Array.isArray(p.images) 
	          ? p.images.map(img => getFullImageUrl(img))
	          : (() => {
	              try {
	                return JSON.parse(p.images || '[]').map(img => getFullImageUrl(img));
	              } catch (e) {
	                console.error('Error parsing repost images:', e);
	                return [];
	              }
	            })()
	      }));
	      
	      // Combine and sort by creation time (most recent first)
	      const allPosts = [...processedOriginalPosts, ...processedReposts].sort((a, b) => {
	        const timeA = a.repost_created_at || a.created_at;
	        const timeB = b.repost_created_at || b.created_at;
	        return (timeB || 0) - (timeA || 0);
	      });
	      
	      setPosts(allPosts);
	      setError(null);
	      
	      // Hydrate interactive metadata for all posts
	      hydrateLikeMetadata(allPosts);
	      hydrateCommentMetadata(allPosts);
	      hydrateRepostMetadata(allPosts);
	    } catch (err) {
      // console.error('Failed to load posts:', err);
      setError('Failed to load posts');
    } finally {
      setIsLoading(false);
    }
  }, [user, hydrateLikeMetadata, hydrateCommentMetadata, hydrateRepostMetadata]);

  useEffect(() => {
    isMounted.current = true;

    if (user?.id || user?.displayName) {
      loadProfileDetails();
      loadPosts();
      // Check friendship status when loading profile
      if (!isOwnProfile && displayUserId) {
        checkFriendshipStatus();
      }
    } else {
      setIsLoading(false);
      setProfileMetaLoading(false);
    }

    return () => {
      isMounted.current = false;
    };
  }, [user, loadPosts, loadProfileDetails, isOwnProfile, displayUserId]);

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto p-4 text-center">
        <p>Please log in to view your profile</p>
      </div>
    );
  }

  const profileName = profileDetails?.display_name || profileDetails?.displayName || user.displayName;
  const profileEmail = profileDetails?.email || user.email;
  const bio = profileDetails?.bio || 'Add a short bio to let others know more about you.';

  const infoItems = [
    {
      label: 'Username',
      value: profileName,
      icon: FiAtSign,
      field: 'displayName',
      placeholder: 'How should others address you?',
      type: 'text'
    },
    {
      label: 'Bio',
      value: profileDetails?.bio,
      icon: FiUser,
      field: 'bio',
      placeholder: 'Share a short story about yourself.',
      type: 'textarea'
    },
    {
      label: 'Major',
      value: profileDetails?.major,
      icon: FiBook,
      field: 'major',
      placeholder: 'Add your major / faculty.',
      type: 'text'
    },
    {
      label: 'Year',
      value: profileDetails?.year,
      icon: FiCalendar,
      field: 'year',
      placeholder: 'What year are you in?',
      type: 'text'
    },
    {
      label: 'Phone',
      value: profileDetails?.phone,
      icon: FiPhone,
      field: 'phone',
      placeholder: 'Optional contact number.',
      type: 'tel'
    },
    {
      label: 'Location',
      value: profileDetails?.location,
      icon: FiMapPin,
      field: 'location',
      placeholder: 'Where can people find you on campus?',
      type: 'text'
    }
  ];

  const [friends, setFriends] = useState([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsError, setFriendsError] = useState(null);
  const [friendsSyncedAt, setFriendsSyncedAt] = useState(null);

  // Interactive functionality states (matching Home page)
  const [likeStatus, setLikeStatus] = useState({});
  const [likeCount, setLikeCount] = useState({});
  const [isLiking, setIsLiking] = useState({});
  const [repostStatus, setRepostStatus] = useState({});
  const [repostCount, setRepostCount] = useState({});
  const [isReposting, setIsReposting] = useState({});
  const [repostInfo, setRepostInfo] = useState({});
  const [comments, setComments] = useState({});
  const [commentInput, setCommentInput] = useState({});
  const [commentCount, setCommentCount] = useState({});
  const [isCommenting, setIsCommenting] = useState({});
  const [expandedComments, setExpandedComments] = useState({});
  const lastCommentSyncRef = useRef({});

  const loadFriends = useCallback(async () => {
    setFriendsLoading(true);
    setFriendsError(null);
    try {
      let res;
      if (isOwnProfile) {
        // Load own friends
        res = await axios.get('/friends/list');
      } else {
        // Load mutual friends with the target user
        res = await axios.get(`/friends/mutual/${displayUserId}`);
      }
      const list = res.data?.data || res.data?.friends || res.data || [];
      setFriends(Array.isArray(list) ? list : []);
      setFriendsSyncedAt(new Date());
    } catch (err) {
      console.error('Failed to load friends list', err);
      setFriendsError('Unable to load friends right now.');
    } finally {
      setFriendsLoading(false);
    }
  }, [isOwnProfile, displayUserId]);

  useEffect(() => {
    if (user) {
      loadFriends();
    }
  }, [user, loadFriends]);

  const openFriendsNav = useCallback(() => {
    if (typeof document === 'undefined') return;
    const trigger = document.querySelector('[data-friends-nav-btn="true"]');
    if (trigger) {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  }, []);

  const openAddFriend = useCallback(() => {
    if (typeof document === 'undefined') return;
    const trigger = document.querySelector('[data-add-friend-btn="true"]');
    if (trigger) {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  }, []);

  const handleFriendCardKeyDown = useCallback((event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFriendsNav();
    }
  }, [openFriendsNav]);

  // Interactive functionality handlers (matching Home page)
  const { showSuccess, showError, showLoading, updateToast } = useToast();

  // Friend status functions
  const checkFriendshipStatus = useCallback(async () => {
    if (!user?.id || !displayUserId || isOwnProfile) return;
    
    setFriendshipLoading(true);
    try {
      const response = await axios.get(`/friends/status/${displayUserId}`);
      setFriendshipStatus(response.data.data.status);
    } catch (error) {
      console.error('Failed to check friendship status:', error);
      setFriendshipStatus('none');
    } finally {
      setFriendshipLoading(false);
    }
  }, [user?.id, displayUserId, isOwnProfile]);

  const sendFriendRequest = useCallback(async () => {
    if (!user?.id || !displayUserId || sendingRequest) return;
    
    // Check if already friends before sending request
    if (friendshipStatus === 'friend') {
      showError('You are already friends with this person');
      return;
    }
    
    if (friendshipStatus === 'pending_sent') {
      showError('Friend request already sent');
      return;
    }
    
    setSendingRequest(true);
    try {
      await axios.post('/friends/request', { recipient_id: displayUserId });
      setFriendshipStatus('pending_sent');
      showSuccess('Friend request sent!');
    } catch (error) {
      console.error('Failed to send friend request:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Failed to send friend request';
      
      // Handle specific "already friends" error
      if (errorMessage.toLowerCase().includes('already friends') || errorMessage.toLowerCase().includes('friendship exists')) {
        setFriendshipStatus('friend');
        showError('You are already friends with this person');
      } else {
        showError(errorMessage);
      }
    } finally {
      setSendingRequest(false);
    }
  }, [user?.id, displayUserId, sendingRequest, friendshipStatus, showSuccess, showError]);

  // Check friendship status when viewing other profiles
  useEffect(() => {
    if (!isOwnProfile && displayUserId && user?.id) {
      checkFriendshipStatus();
    } else {
      setFriendshipStatus(null);
    }
  }, [displayUserId, isOwnProfile, user?.id]);

  const handleToggleLike = useCallback(async (postId) => {
    if (isLiking[postId]) return;
    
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
      
      setLikeStatus((prev) => ({ ...prev, [postId]: !!data?.liked }));
      setLikeCount((prev) => ({
        ...prev,
        [postId]: data?.likes_count ?? prev[postId]
      }));
    } catch (toggleError) {
      console.error('Failed to toggle like', toggleError);
      
      setLikeStatus((prev) => ({ ...prev, [postId]: previouslyLiked }));
      setLikeCount((prev) => ({ ...prev, [postId]: previousCount }));
    } finally {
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
        setRepostStatus((prev) => ({ ...prev, [postId]: false }));
        showSuccess('Repost removed');
      } else {
        const { data } = await axios.post(`/posts/${postId}/repost`);
        setRepostStatus((prev) => ({ ...prev, [postId]: true }));
        showSuccess('Post reposted!');
      }
    } catch (repostError) {
      console.error('Failed to toggle repost', repostError);
      setRepostStatus((prev) => ({ ...prev, [postId]: previouslyReposted }));
      const errorMsg = repostError.response?.data?.error || 'Failed to repost';
      showError(errorMsg);
    } finally {
      setIsReposting((prev) => ({ ...prev, [postId]: false }));
    }
  }, [isReposting, repostStatus, showSuccess, showError]);

  const refreshCommentCount = useCallback(async (postId, options = {}) => {
    const { force = false } = options;
    const lastSync = lastCommentSyncRef.current[postId] || 0;
    const now = Date.now();
    
    if (!force && (now - lastSync) < 5000) return;
    
    try {
      const { data } = await axios.get('/comments/count', { params: { post_id: postId } });
      setCommentCount((prev) => ({ ...prev, [postId]: data?.count ?? prev[postId] ?? 0 }));
      lastCommentSyncRef.current[postId] = now;
    } catch (countError) {
      console.warn('Failed to refresh comment count', countError);
    }
  }, []);

  const loadCommentsForPost = useCallback(async (postId, options = {}) => {
    const { silent = false } = options;
    
    if (!silent) {
      setComments((prev) => ({
        ...prev,
        [postId]: []
      }));
    }
    
    try {
      const [listRes, countRes] = await Promise.all([
        axios.get('/comments/list', { params: { post_id: postId } }),
        axios.get('/comments/count', { params: { post_id: postId } })
      ]);
      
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
  }, []);

  const handleAddComment = useCallback(async (postId) => {
    const content = (commentInput[postId] || '').trim();
    if (!content || isCommenting[postId]) return;
    
    const optimisticComment = {
      id: `optimistic-${Date.now()}`,
      content,
      author_name: user?.display_name || 'You',
      created_at: Math.floor(Date.now() / 1000)
    };
    
    setIsCommenting((prev) => ({ ...prev, [postId]: true }));
    setComments((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), optimisticComment]
    }));
    setCommentCount((prev) => ({
      ...prev,
      [postId]: (prev[postId] || []).length
    }));
    setCommentInput((prev) => ({ ...prev, [postId]: '' }));
    
    const toastId = showLoading('Posting comment...');
    
    try {
      const { data } = await axios.post('/comments/add', {
        post_id: postId,
        content
      });
      
      setComments((prev) => ({
        ...prev,
        [postId]: (prev[postId] || [])
          .filter((c) => c.id !== optimisticComment.id)
          .concat(data?.comment ? [data.comment] : [])
      }));
      updateToast(toastId, 'success', 'Comment posted!');
    } catch (sendError) {
      console.error('Failed to post comment', sendError);
      setComments((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).filter((c) => c.id !== optimisticComment.id)
      }));
      setCommentCount((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).length
      }));
      setCommentInput((prev) => ({ ...prev, [postId]: content }));
      updateToast(toastId, 'error', 'Failed to post comment');
    } finally {
      setIsCommenting((prev) => ({ ...prev, [postId]: false }));
    }
  }, [commentInput, isCommenting, user, showLoading, updateToast]);

  const toggleComments = useCallback((postId) => {
    setExpandedComments((prev) => {
      const newState = { ...prev, [postId]: !prev[postId] };
      if (newState[postId]) {
        loadCommentsForPost(postId);
      }
      return newState;
    });
  }, [loadCommentsForPost]);

  const completedFields = infoItems.filter(item => {
    const value = item.value;
    if (value === null || value === undefined) return false;
    return String(value).trim().length > 0;
  }).length;

  const completionPercent = Math.round((completedFields / infoItems.length) * 100);

  const detailChips = [
    {
      label: 'Major',
      hint: 'Academic focus',
      value: profileDetails?.major || 'Add your major',
      icon: FiBook,
      accent: 'from-primary-red/30 via-rose-500/20 to-transparent'
    },
    {
      label: 'Year',
      hint: 'Batch start year',
      value: profileDetails?.year || 'Add your year',
      icon: FiCalendar,
      accent: 'from-amber-400/25 via-yellow-300/10 to-transparent'
    },
    {
      label: 'Location',
      hint: 'Campus presence',
      value: profileDetails?.location || 'Add your location',
      icon: FiMapPin,
      accent: 'from-emerald-400/25 via-emerald-300/10 to-transparent'
    },
    {
      label: 'Phone',
      hint: 'Direct contact',
      value: profileDetails?.phone || 'Add your phone',
      icon: FiPhone,
      isLink: Boolean(profileDetails?.phone),
      accent: 'from-sky-400/25 via-indigo-300/10 to-transparent'
    }
  ];

  const friendsInsight = useMemo(() => {
    const total = friends.length;
    if (total === 0) return 'No connections yet';
    if (total === 1) return 'Just getting started';
    if (total < 5) return 'Small but mighty circle';
    if (total < 15) return 'Growing network';
    return 'You’re well connected!';
  }, [friends.length]);

  const recentFriends = useMemo(() => {
    return friends
      .slice()
      .sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0))
      .slice(0, 4)
      .map(friend => ({
        id: friend.id,
        name: friend.display_name || friend.displayName || friend.name || 'Unknown',
        email: friend.email,
        avatar: friend.avatar,
        createdAt: friend.created_at || friend.createdAt,
        mutual: friend.mutual_count ?? friend.mutualCount ?? null
      }));
  }, [friends]);

  const lastSyncedLabel = useMemo(() => {
    if (!friendsSyncedAt) return null;
    return formatConnectionRelative(friendsSyncedAt);
  }, [friendsSyncedAt]);

  return (
    <div className="max-w-6xl mx-auto animate-fade-in px-4 sm:px-8 lg:px-0 py-8 space-y-10">
      <input
        ref={avatarFileInputRef}
        type="file"
        accept={ALLOWED_AVATAR_TYPES.join(',')}
        className="hidden"
        onChange={handleAvatarSelectFile}
      />
      {/* Unified Profile Overview - Redesigned */}
      <div className="mb-8">
        <div className="relative overflow-hidden rounded-3xl border border-gray-200/60 bg-white px-6 py-5 sm:px-8 sm:py-5 shadow-[0_12px_40px_rgba(15,23,42,0.08)]">
          {/* Left gradient accent stripe */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-primary-red via-rose-400 to-amber-400 rounded-l-3xl" />
          
          {/* Subtle background gradient */}
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-white/40 via-transparent to-white/20 opacity-40" />
          
          <div className="relative grid gap-6 lg:gap-8 lg:grid-cols-[1.2fr_1fr]">
            {/* Main content column */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-start sm:gap-5 gap-4">
                {/* Avatar with gradient ring */}
                <div className="relative flex-shrink-0 w-20 h-20 sm:w-24 sm:h-24">
                  <div className="absolute inset-0 rounded-[1.75rem] bg-gradient-to-br from-primary-red via-rose-400 to-amber-400 p-[3px] opacity-100">
                    <div className="h-full w-full rounded-[1.625rem] bg-white" />
                  </div>
                  <div className="relative group h-full w-full">
                    <div className="relative h-full w-full rounded-[1.625rem] overflow-hidden flex items-center justify-center bg-gradient-to-br from-primary-red via-rose-400 to-amber-400 text-white text-3xl sm:text-4xl font-bold shadow-lg">
                      {getAvatarUrl() ? (
                        <img
                          src={getAvatarUrl()}
                          alt={`${profileName || 'User'} avatar`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>{getAvatarInitials()}</span>
                      )}
                      {isOwnProfile && (
                        <button
                          type="button"
                          onClick={openAvatarFileDialog}
                          className="absolute inset-0 hidden group-hover:flex flex-col items-center justify-center gap-2 bg-black/55 text-white transition"
                        >
                          <FiCamera size={18} />
                          <span className="text-xs font-semibold uppercase tracking-[0.2em]">Update</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {avatarError && !avatarEditorOpen && (
                    <p className="mt-2 text-xs font-semibold text-red-600">{avatarError}</p>
                  )}
                </div>
                
                {/* Profile info */}
                <div className="flex-1 min-w-0">
                  <div className="space-y-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.3em] text-gray-400 font-medium">{isOwnProfile ? 'Your Profile' : 'Profile'}</p>
                      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 leading-tight">{profileName}</h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-gray-100/80 px-3 py-1.5 text-xs font-medium text-gray-600">
                        <FiAtSign size={12} className="text-primary-red" />
                        <span className="truncate">{profileEmail}</span>
                      </div>
                      {!isOwnProfile && (
                        <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium">
                          {friendshipLoading ? (
                            <div className="flex items-center gap-1.5 text-gray-500">
                              <div className="w-2 h-2 rounded-full bg-gray-400 animate-pulse" />
                              <span>Loading...</span>
                            </div>
                          ) : friendshipStatus === 'friend' ? (
                            <div className="flex items-center gap-1.5 bg-green-50 text-green-700 px-2 py-1 rounded-full">
                              <FiUsers size={12} />
                              <span>Friends</span>
                            </div>
                          ) : friendshipStatus === 'pending_sent' ? (
                            <div className="flex items-center gap-1.5 bg-yellow-50 text-yellow-700 px-2 py-1 rounded-full">
                              <FiClock size={12} />
                              <span>Request Sent</span>
                            </div>
                          ) : friendshipStatus === 'pending_received' ? (
                            <div className="flex items-center gap-1.5 bg-blue-50 text-blue-700 px-2 py-1 rounded-full">
                              <FiUserPlus size={12} />
                              <span>Request Received</span>
                            </div>
                          ) : (
                            <button
                              onClick={sendFriendRequest}
                              disabled={sendingRequest}
                              className="flex items-center gap-1.5 bg-primary-red text-white px-3 py-1.5 rounded-full hover:bg-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {sendingRequest ? (
                                <>
                                  <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                  <span>Sending...</span>
                                </>
                              ) : (
                                <>
                                  <FiUserPlus size={12} />
                                  <span>Add Friend</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                      {profileDetails?.suspended ? (
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-red-50/80 px-3 py-1.5 text-xs font-semibold text-red-700">
                          <FiAlertCircle size={12} />
                          Suspended
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50/80 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Active
                        </div>
                      )}
                    </div>
                    {avatarUploading && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-600">
                        <FiRefreshCcw className="animate-spin" size={12} />
                        Saving...
                      </span>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Bio */}
              <p className="text-gray-700 leading-relaxed text-sm sm:text-base font-medium max-w-2xl">
                {bio || 'Tell the community what drives you at MIU.'}
              </p>
              
              {/* Detail chips - horizontal scroll on mobile */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-2">
                {detailChips.map((chip) => (
                  <div
                    key={chip.label}
                    className="relative overflow-hidden rounded-2xl border border-gray-200/60 bg-gradient-to-br from-white/80 to-gray-50/60 px-4 py-3.5 flex items-start gap-3 hover:border-gray-300/80 transition-colors"
                  >
                    <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-red/15 to-rose-300/10 text-primary-red flex-shrink-0">
                      <chip.icon size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">{chip.label}</p>
                      <p className="text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">{chip.hint}</p>
                      {chip.isLink && chip.value && chip.value !== 'Add your phone' ? (
                        <a href={`tel:${chip.value}`} className="relative mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary-red hover:underline">
                          {chip.value}
                        </a>
                      ) : (
                        <p className={`relative mt-1 text-sm font-semibold truncate ${chip.value.includes('Add') ? 'text-gray-400' : 'text-gray-900'}`}>
                          {chip.value}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Right panel - Profile completion & stats */}
            <div className="rounded-2xl border border-gray-200/60 bg-gradient-to-br from-white/70 to-gray-50/70 p-5 sm:p-6 flex flex-col gap-4">
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.3em] text-gray-500 font-semibold">Profile Strength</p>
                <h3 className="text-xl font-bold text-gray-900">Complete your profile</h3>
                <p className="text-xs text-gray-600">Updates are saved instantly.</p>
              </div>
              
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.25em] text-gray-500 font-semibold">Completion</p>
                    <p className="text-2xl font-bold text-primary-red">{completionPercent}%</p>
                  </div>
                  {isOwnProfile && (
                  <button
                    type="button"
                    onClick={handleEditButtonClick}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition whitespace-nowrap ${
                      showEditPanel
                        ? 'bg-gray-200/60 text-gray-900 hover:bg-gray-300/60'
                        : 'bg-gradient-to-r from-primary-red to-rose-500 text-white shadow-lg shadow-primary-red/25 hover:shadow-lg hover:shadow-primary-red/35'
                    }`}
                  >
                    {showEditPanel ? (
                      <>
                        <FiX size={14} />
                        Done
                      </>
                    ) : (
                      <>
                        <FiEdit2 size={14} />
                        Edit
                      </>
                    )}
                  </button>
                )}
                </div>
                
                <div className="h-2 w-full rounded-full bg-gray-200/60 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary-red via-rose-400 to-amber-300 transition-all duration-500"
                    style={{ width: `${completionPercent}%` }}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-gray-200/60">
                  <div className="rounded-xl bg-gradient-to-br from-rose-50/80 to-red-50/60 px-3 py-3 text-center border border-gray-200/40">
                    <p className="text-xl font-bold text-primary-red">{posts.length}</p>
                    <p className="text-[9px] uppercase tracking-[0.2em] text-gray-600 font-semibold mt-0.5">Posts</p>
                  </div>
                  <div className="rounded-xl bg-gradient-to-br from-emerald-50/80 to-green-50/60 px-3 py-3 text-center border border-gray-200/40">
                    <p className="text-xl font-bold text-emerald-600">
                      {posts.filter(p => p.status === 'resolved').length}
                    </p>
                    <p className="text-[9px] uppercase tracking-[0.2em] text-gray-600 font-semibold mt-0.5">Resolved</p>
                  </div>
                </div>
              </div>
            </div>
            {avatarEditorOpen && avatarTempUrl && isOwnProfile && (
              <div className="fixed inset-0 z-[120] flex items-center justify-center">
                <div className="absolute inset-0 bg-black/60" onClick={closeAvatarEditor} />
                <div className="relative z-10 w-full max-w-3xl mx-auto rounded-3xl bg-white shadow-2xl border border-gray-200/70 overflow-hidden">
                  <div className="flex flex-col sm:flex-row">
                    <div className="flex-1 bg-gray-50 p-6 flex flex-col items-center justify-center">
                      <div className="relative w-full aspect-square max-w-[420px]">
                        <Cropper
                          image={avatarTempUrl}
                          crop={avatarCrop}
                          zoom={avatarZoom}
                          aspect={1}
                          cropShape={avatarTargetShape === 'round' ? 'round' : 'rect'}
                          onCropChange={setAvatarCrop}
                          onZoomChange={setAvatarZoom}
                          onCropComplete={onAvatarCropComplete}
                          showGrid={false}
                        />
                      </div>
                    </div>
                    <div className="w-full sm:w-72 p-6 space-y-6">
                      <div>
                        <p className="text-xs uppercase tracking-[0.25em] text-gray-500 font-semibold">Adjust</p>
                        <div className="mt-3 space-y-3">
                          <label className="block text-xs font-semibold text-gray-600">Zoom</label>
                          <input
                            type="range"
                            min="1"
                            max="4"
                            step="0.05"
                            value={avatarZoom}
                            onChange={(e) => setAvatarZoom(Number(e.target.value))}
                            className="w-full accent-primary-red"
                          />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.25em] text-gray-500 font-semibold">Shape</p>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setAvatarTargetShape('round')}
                            className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-sm font-semibold transition ${avatarTargetShape === 'round' ? 'border-primary-red bg-rose-50 text-primary-red' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
                          >
                            <FiCircle size={16} /> Circle
                          </button>
                          <button
                            type="button"
                            onClick={() => setAvatarTargetShape('square')}
                            className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-sm font-semibold transition ${avatarTargetShape === 'square' ? 'border-primary-red bg-rose-50 text-primary-red' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
                          >
                            <FiSquare size={16} /> Square
                          </button>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.25em] text-gray-500 font-semibold">Source</p>
                        <div className="mt-3 space-y-2">
                          <button
                            type="button"
                            onClick={openAvatarFileDialog}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:border-gray-300"
                          >
                            <FiUpload size={16} /> Choose another image
                          </button>
                          <button
                            type="button"
                            onClick={openAvatarForReCrop}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:border-gray-300"
                          >
                            <FiCrop size={16} /> Reset crop
                          </button>
                        </div>
                      </div>
                      {avatarError && (
                        <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">
                          {avatarError}
                        </div>
                      )}
                      <div className="flex flex-col gap-2 pt-2">
                        <button
                          type="button"
                          onClick={uploadCroppedAvatar}
                          disabled={avatarUploading}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary-red to-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {avatarUploading ? (
                            <>
                              <FiRefreshCcw size={16} className="animate-spin" />
                              Saving...
                            </>
                          ) : (
                            <>
                              <FiCheck size={16} /> Save picture
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={closeAvatarEditor}
                          disabled={avatarUploading}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:border-gray-300 disabled:opacity-50"
                        >
                          <FiX size={16} /> Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {showEditPanel && isOwnProfile && (
              <div
                ref={editPanelRef}
                className="lg:col-span-2 rounded-2xl border border-gray-200/60 bg-gradient-to-br from-white/80 to-gray-50/60 p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
              >
                <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-gray-500 font-semibold">Edit profile</p>
                    <p className="text-sm text-gray-700">Update your details and save instantly.</p>
                  </div>
                  <button
                    type="button"
                    onClick={closeEditPanel}
                    className="inline-flex items-center gap-2 rounded-full bg-gray-200/60 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-300/60 transition"
                  >
                    <FiX size={16} />
                    Close
                  </button>
                </div>

                {actionFeedback && (
                  <div
                    className={`mb-4 flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium ${
                      actionFeedback.type === 'error'
                        ? 'border-red-200/60 bg-red-50/80 text-red-700'
                        : 'border-emerald-200/60 bg-emerald-50/80 text-emerald-700'
                    }`}
                  >
                    {actionFeedback.type === 'error' ? <FiAlertTriangle size={18} /> : <FiCheck size={18} />}
                    <span>{actionFeedback.message}</span>
                  </div>
                )}

                <div className="space-y-3">
                  {profileMetaLoading ? (
                    <>
                      <Skeleton height={90} baseColor="#e5e7eb" highlightColor="#f3f4f6" />
                      <Skeleton height={90} baseColor="#e5e7eb" highlightColor="#f3f4f6" />
                      <Skeleton height={90} baseColor="#e5e7eb" highlightColor="#f3f4f6" />
                    </>
                  ) : (
                    infoItems.map(item => {
                      const isActive = activeField === item.field;
                      const currentValue = item.field === 'displayName'
                        ? profileDetails?.display_name || profileDetails?.displayName || ''
                        : profileDetails?.[item.field] || '';
                      const formValue = editForm[item.field] ?? '';
                      const isSaving = savingProfile && fieldInFlight === item.field;

                      return (
                        <div
                          key={item.field}
                          className={`rounded-2xl border bg-white/60 px-4 py-4 transition-all ${
                            isActive ? 'border-primary-red/40 bg-white ring-2 ring-primary-red/20 shadow-md' : 'border-gray-200/60 hover:border-gray-300/80'
                          }`}
                        >
                          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div className="flex flex-1 gap-3">
                              <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-red/15 to-rose-300/10 text-primary-red flex-shrink-0">
                                <item.icon size={16} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs uppercase tracking-[0.2em] text-gray-600 font-semibold">{item.label}</p>
                                {isActive ? (
                                  <div className="mt-2">
                                    {item.type === 'textarea' ? (
                                      <textarea
                                        rows={3}
                                        className="w-full rounded-xl border border-gray-300/60 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-red/40 focus:border-primary-red/40"
                                        placeholder={item.placeholder}
                                        value={formValue}
                                        onChange={(e) => handleFieldChange(item.field, e.target.value)}
                                      />
                                    ) : (
                                      <input
                                        type={item.type}
                                        className="w-full rounded-xl border border-gray-300/60 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-red/40 focus:border-primary-red/40"
                                        placeholder={item.placeholder}
                                        value={formValue}
                                        onChange={(e) => handleFieldChange(item.field, e.target.value)}
                                      />
                                    )}
                                    <div className="mt-2.5 flex flex-wrap gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleSubmitField(item.field)}
                                        disabled={isSaving}
                                        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary-red to-rose-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:shadow-lg hover:shadow-primary-red/25 disabled:cursor-not-allowed disabled:opacity-60"
                                      >
                                        <FiCheck size={14} />
                                        {isSaving ? 'Saving...' : 'Save'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleCancelEdit}
                                        className="inline-flex items-center gap-2 rounded-full bg-gray-200/60 px-4 py-1.5 text-xs font-semibold text-gray-900 hover:bg-gray-300/60 transition"
                                      >
                                        <FiX size={14} />
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-sm font-semibold text-gray-900 mt-1">
                                    {currentValue ? (
                                      item.field === 'phone' ? (
                                        <a href={`tel:${currentValue}`} className="text-primary-red hover:underline">
                                          {currentValue}
                                        </a>
                                      ) : (
                                        currentValue
                                      )
                                    ) : (
                                      <span className="text-gray-400">Not set</span>
                                    )}
                                  </p>
                                )}
                                {!isActive && (
                                  <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                                    <FiInfo size={12} className="opacity-60" />
                                    {item.placeholder}
                                  </p>
                                )}
                              </div>
                            </div>
                            {!isActive && (
                              <div className="flex items-center gap-2 self-start md:self-auto">
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(item.field)}
                                  className="rounded-full bg-gray-200/60 p-1.5 text-gray-700 transition hover:bg-gray-300/60"
                                  aria-label={`Edit ${item.label}`}
                                >
                                  <FiEdit2 size={14} />
                                </button>
                                {currentValue && (
                                  <button
                                    type="button"
                                    onClick={() => handleClearField(item.field)}
                                    className="rounded-full bg-red-50/60 p-1.5 text-red-600 transition hover:bg-red-100/60"
                                    aria-label={`Clear ${item.label}`}
                                  >
                                    <FiTrash2 size={14} />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {profileMetaError && (
                  <p className="mt-4 text-xs text-red-700 bg-red-50/80 border border-red-200/60 rounded-lg px-3 py-2">
                    {profileMetaError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Friends Section */}
      <div className="mb-10">
        <section className="relative overflow-hidden rounded-[2.25rem] border border-white/80 bg-gradient-to-br from-white via-white to-[#fff5f5] px-5 py-6 sm:px-9 sm:py-8 shadow-[0_25px_70px_rgba(15,23,42,0.12)]">
          <div className="pointer-events-none absolute inset-0 opacity-70">
            <div className="absolute -top-16 -right-10 h-40 w-40 rounded-full bg-primary-red/15 blur-3xl" />
            <div className="absolute -bottom-20 -left-8 h-48 w-48 rounded-full bg-emerald-200/20 blur-[120px]" />
          </div>

          <div className="relative mb-6 grid gap-5 lg:grid-cols-[2fr_1fr] lg:items-center">
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.4em] text-gray-400">
                {isOwnProfile ? 'Friends' : 'Mutual Friends'}
              </p>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:gap-3">
                <h2 className="text-2xl font-semibold text-gray-900 leading-snug">
                  {isOwnProfile ? 'Connections' : 'Mutual Connections'} · <span className="text-primary-red">{friends.length}</span>
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-red/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-primary-red">
                  {friendsInsight}
                </span>
              </div>
              {lastSyncedLabel && (
                <p className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-gray-500 shadow-sm">
                  <FiClock size={12} className="text-primary-red" />
                  Updated {lastSyncedLabel}
                </p>
              )}
            </div>
            <div className="relative flex flex-wrap gap-2 justify-start lg:justify-end">
              <button
                type="button"
                onClick={loadFriends}
                disabled={friendsLoading}
                className="inline-flex items-center gap-2 rounded-full border border-gray-200/80 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:border-gray-300 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FiRefreshCcw className={friendsLoading ? 'animate-spin' : ''} size={14} />
                Refresh
              </button>
              <button
                type="button"
                onClick={openAddFriend}
                className="inline-flex items-center gap-2 rounded-full bg-gray-900/90 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-gray-900/25 hover:bg-gray-900"
              >
                <FiUserPlus size={14} />
                Add friend
              </button>
              <button
                type="button"
                onClick={openFriendsNav}
                className="inline-flex items-center gap-2 rounded-full border border-white bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-900 shadow-sm hover:border-primary-red/40"
              >
                Open hub
                <FiArrowRight size={12} />
              </button>
            </div>
          </div>

          {friendsError && (
            <div className="relative mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-red-100 bg-red-50/80 px-4 py-3 text-sm text-red-600 shadow-sm">
              <FiAlertTriangle className="flex-shrink-0" size={16} />
              <span className="flex-1 min-w-0">{friendsError}</span>
              <button
                type="button"
                onClick={loadFriends}
                className="rounded-full border border-red-200/70 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-red-600 hover:bg-white"
              >
                Retry
              </button>
            </div>
          )}

          {friendsLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(3)].map((_, idx) => (
                <div key={idx} className="animate-pulse rounded-2xl border border-white/80 bg-white/70 px-4 py-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-2xl bg-gray-200" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 rounded-full bg-gray-200" />
                      <div className="h-3 w-1/2 rounded-full bg-gray-100" />
                    </div>
                  </div>
                  <div className="mt-3 h-2.5 rounded-full bg-gray-100" />
                  <div className="mt-2 h-2.5 w-1/3 rounded-full bg-gray-100" />
                </div>
              ))}
            </div>
          ) : friends.length === 0 ? (
            <>
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-white/70 px-6 py-10 text-center shadow-inner shadow-white/60">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-red/10 text-primary-red">
                  <Users size={24} />
                </div>
                <p className="text-lg font-semibold text-gray-900">
                  {isOwnProfile ? "You haven't added friends yet" : "No mutual friends"}
                </p>
                <p className="mt-2 text-sm text-gray-500">
                  {isOwnProfile 
                    ? "Start building your MIU network. Search by name or email to send invitations."
                    : "You don't have any friends in common with this user."
                  }
                </p>
                {isOwnProfile && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={openAddFriend}
                      className="inline-flex items-center gap-2 rounded-full bg-primary-red text-white px-5 py-2 text-sm font-semibold shadow-lg shadow-primary-red/30 hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-200"
                    >
                      <FiUserPlus size={16} />
                      Find friends
                    </button>
                    <button
                      type="button"
                      onClick={openFriendsNav}
                      className="inline-flex items-center gap-2 rounded-full border border-gray-200 px-5 py-2 text-sm font-semibold text-gray-700 hover:border-gray-300"
                    >
                      Explore hub
                      <FiArrowRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {recentFriends.map(friend => {
                  const isNew = isWithinLastDays(friend.createdAt, 10);
                  const statusLabel = isNew ? 'New connection' : `Connected ${formatConnectionRelative(friend.createdAt)}`;
                  return (
                    <div
                      key={friend.id || friend.email}
                      role="button"
                      tabIndex={0}
                      onClick={openFriendsNav}
                      onKeyDown={handleFriendCardKeyDown}
                      className="group relative flex flex-col gap-3 rounded-2xl border border-white/80 bg-white/80 px-4 py-4 shadow-[0_16px_30px_rgba(15,23,42,0.08)] transition hover:-translate-y-1 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-red/40"
                      aria-label={`Open friends hub for ${friend.name}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-red/10 text-primary-red font-semibold">
                          {buildInitials(friend.name, friend.email)}
                          {isNew && (
                            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{friend.name}</p>
                          <p className="text-xs text-gray-500 truncate">{friend.email || 'No email provided'}</p>
                        </div>
                        <FiMoreHorizontal className="ml-auto text-gray-300 group-hover:text-gray-500" />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 ${
                            isNew ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          <span className={`h-2 w-2 rounded-full ${isNew ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                          {statusLabel}
                        </span>
                        {friend.mutual !== null && friend.mutual !== undefined && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1 text-gray-600">
                            {friend.mutual} mutual
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={openFriendsNav}
                  className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-white/70 px-4 py-4 text-center text-gray-500 transition hover:border-primary-red/40 hover:text-primary-red focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-red/30"
                >
                  <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary-red/5 text-primary-red">
                    <Users size={22} />
                  </div>
                  <p className="text-sm font-semibold text-gray-800">Open Friends Hub</p>
                  <p className="text-xs text-gray-500">See the full list & presence</p>
                </button>
              </div>
            </>
          )}
        </section>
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
          <div className="w-full max-w-2xl mx-auto space-y-4">
            {posts.map((post) => (
              <motion.div
                key={post.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white/80 backdrop-blur-xl rounded-xl shadow-[0_20px_45px_rgba(15,23,42,0.08)] hover:shadow-[0_25px_60px_rgba(15,23,42,0.12)] border border-white/70 overflow-hidden transition-shadow duration-300"
              >
                {/* Repost Banner - Show if this is a repost */}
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
                />
                
                {/* Post Description */}
                {(post.title || post.description) && (
                  <div className="px-3 pb-3 space-y-1">
                    {post.title && (
                      <h3 className="text-base font-semibold text-gray-900">{post.title}</h3>
                    )}
                    
                    {post.description && (
                      <p className="text-sm text-gray-700 whitespace-pre-line">{post.description}</p>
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
                
                {/* Post Actions - Interactive (matching Home page) */}
                <div className="px-3 pb-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <div className="flex items-center space-x-4 text-sm">
                    {/* Like Button */}
                    <motion.button 
                      onClick={() => handleToggleLike(post.id)}
                      disabled={isLiking[post.id]}
                      className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed ${likeStatus[post.id] ? 'text-red-500' : 'text-gray-700 hover:text-red-500'}`}
                      aria-pressed={likeStatus[post.id]}
                      aria-label={likeStatus[post.id] ? 'Unlike post' : 'Like post'}
                    >
                      <motion.div
                        key={`heart-${post.id}-${likeStatus[post.id]}`}
                        animate={likeStatus[post.id] ? { scale: [1, 1.25, 1], rotate: [0, -8, 0] } : { scale: [1, 0.85, 1.05], rotate: [0, 8, 0] }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                        className={`p-1 rounded-full transition-shadow ${likeStatus[post.id] ? 'bg-red-100 text-red-500 shadow-[0_0_25px_rgba(248,113,113,0.45)]' : 'bg-white/70 text-gray-500 hover:shadow-[0_0_20px_rgba(248,113,113,0.35)]'}`}
                      >
                        {likeStatus[post.id] ? (
                          <FiHeart className="fill-current" size={16} />
                        ) : (
                          <FiHeart size={16} />
                        )}
                      </motion.div>
                      <motion.span
                        key={`count-${post.id}-${likeCount[post.id] || post.likes_count || 0}`}
                        initial={{ scale: 1 }}
                        animate={{ scale: likeStatus[post.id] ? [1, 1.2, 1] : 1 }}
                        transition={{ duration: 0.2 }}
                      >
                        {likeCount[post.id] ?? (post.likes_count ?? 0)}
                      </motion.span>
                    </motion.button>

                    {/* Comment Button */}
                    <motion.button 
                      onClick={() => toggleComments(post.id)}
                      className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all ${expandedComments[post.id] ? 'text-blue-500' : 'text-gray-700 hover:text-blue-500'}`}
                      aria-label={`View comments. ${commentCount[post.id] ?? (post.comments_count ?? 0)} comments`}
                      title={`View comments. ${commentCount[post.id] ?? (post.comments_count ?? 0)} comments`}
                    >
                      <motion.div
                        key={`comment-icon-${post.id}-${expandedComments[post.id]}`}
                        animate={expandedComments[post.id] ? { rotate: [0, -10, 10, -10, 0] } : { rotate: 0 }}
                        transition={{ duration: 0.4, ease: 'easeInOut' }}
                        className="p-1 rounded-full bg-white/70 text-gray-500 hover:bg-blue-100 hover:text-blue-500 hover:shadow-[0_0_20px_rgba(59,130,246,0.35)] transition-all"
                      >
                        <FiMessageCircle size={16} />
                      </motion.div>
                      {commentCount[post.id] > 0 && (
                        <motion.span
                          key={`comment-count-${post.id}-${commentCount[post.id]}`}
                          initial={{ scale: 1 }}
                          animate={{ scale: expandedComments[post.id] ? [1, 1.1, 1] : 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          {commentCount[post.id] ?? (post.comments_count ?? 0)}
                        </motion.span>
                      )}
                    </motion.button>

                    {/* Repost Button */}
                    <motion.button 
                      onClick={() => handleToggleRepost(post.id)}
                      disabled={isReposting[post.id]}
                      className={`flex items-center space-x-2 rounded-full px-3 py-1 text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed ${repostStatus[post.id] ? 'text-green-500' : 'text-gray-700 hover:text-green-500'}`}
                      aria-label={repostStatus[post.id] ? 'Remove repost' : 'Repost post'}
                      title={repostStatus[post.id] ? 'Remove repost' : 'Repost post'}
                    >
                      <motion.div
                        key={`repost-icon-${post.id}-${repostStatus[post.id]}`}
                        animate={repostStatus[post.id] ? { scale: [1, 1.2, 1], rotate: [0, 180, 360] } : { scale: 1, rotate: 0 }}
                        transition={{ duration: 0.5, ease: 'easeInOut' }}
                        className={`p-1 rounded-full transition-shadow ${repostStatus[post.id] ? 'bg-green-100 text-green-500 shadow-[0_0_25px_rgba(34,197,94,0.45)]' : 'bg-white/70 text-gray-500 hover:shadow-[0_0_20px_rgba(34,197,94,0.35)]'}`}
                      >
                        <FiRepeat size={16} />
                      </motion.div>
                      <span>{repostStatus[post.id] ? 'Reposted' : 'Repost'}</span>
                    </motion.button>
                  </div>
                  
                  {post.location && (
                    <div className="flex items-center text-sm text-gray-500">
                      <FiMapPin size={14} className="mr-1 text-red-500" />
                      {post.location}
                    </div>
                  )}
                </div>

                {/* Comments Section - Interactive (matching Home page) */}
                {expandedComments[post.id] && (
                  <motion.div
                    key={`comment-panel-${post.id}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="border-t border-gray-100 bg-gray-50/50"
                  >
                    <div className="px-3 py-3 space-y-3">
                      {comments[post.id]?.length === 0 ? (
                        <div className="text-center py-4">
                          <FiMessageCircle className="mx-auto text-gray-400 mb-2" size={24} />
                          <p className="text-sm text-gray-500">No comments yet. Be the first to comment!</p>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {comments[post.id]?.map((comment) => (
                            <div key={comment.id} className="flex items-start space-x-2 p-2 rounded-lg bg-white/50">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                {(comment.author_name || 'User').charAt(0).toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center space-x-2">
                                  <span className="font-semibold text-gray-800">{comment.author_name || 'Member'}</span>
                                  <span className="text-xs text-gray-500">{formatCommentTimestamp(comment.created_at)}</span>
                                </div>
                                <p className="text-sm text-gray-700 mt-1">{comment.content}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      
                      {/* Comment Input */}
                      <div className="flex items-center space-x-2 pt-2 border-t border-gray-200">
                        <textarea
                          id={`comment-${post.id}`}
                          name={`comment-${post.id}`}
                          value={commentInput[post.id] || ''}
                          onChange={(e) => handleCommentInputChange(post.id, e.target.value)}
                          placeholder="Add a comment..."
                          className="flex-1 resize-none rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          rows={2}
                          aria-label="Add a comment"
                        />
                        {(commentInput[post.id]?.trim().length > 0 || isCommenting[post.id]) && (
                          <motion.button
                            onClick={() => handleAddComment(post.id)}
                            disabled={isCommenting[post.id] || !commentInput[post.id]?.trim().length}
                            animate={isCommenting[post.id] ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                            transition={isCommenting[post.id] ? { repeat: Infinity, duration: 1.2, ease: 'easeInOut' } : { duration: 0.2 }}
                            className={`flex items-center justify-center rounded-full p-2 text-white ${isCommenting[post.id] ? 'bg-blue-300' : 'bg-blue-500 hover:bg-blue-600'} disabled:opacity-60`}
                            aria-label="Post comment"
                          >
                            {isCommenting[post.id] ? (
                              <motion.div
                                animate={{ rotate: 360 }}
                                transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                              >
                                <FiRepeat size={16} />
                              </motion.div>
                            ) : (
                              <FiRepeat size={16} className="rotate-90" />
                            )}
                          </motion.button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <ImageModal selectedImage={selectedImage} setSelectedImage={setSelectedImage} />
    </div>
  );
}
