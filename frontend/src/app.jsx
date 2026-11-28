import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import api, { loadLocalToken, setAuthToken, API_URL, getAuthToken, clearAuth, getValidToken } from './api/api';
import socket from './realtime/socket';
import { Users, Bell, UserPlus, Search, Circle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import LogoIntro from './components/LogoIntro';
import { FiMessageCircle, FiPlus, FiBell, FiSearch, FiX } from 'react-icons/fi';
import OfflineStatus from './components/OfflineStatus';
import Toast from './components/Toast/Toast';

// Lazily load page components to reduce initial bundle size (code-splitting)
const Home = lazy(() => import('./pages/Home'));
const CreatePost = lazy(() => import('./pages/CreatePost'));
const Messages = lazy(() => import('./pages/Messages'));
const Profile = lazy(() => import('./pages/Profile'));
const PostDetail = lazy(() => import('./pages/PostDetail'));
const Login = lazy(() => import('./pages/Login'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));

const SLOGAN_REVEAL_DELAY = 2600;

/**
 * Navbar Component - Moved outside to prevent recreating on each render
 */
const Navbar = React.memo(({ 
  user, 
  searchQuery, 
  isSearching,
  showSearchResults,
  searchResults,
  handleSearchChange,
  clearSearch,
  handleViewPost,
  handleLogout,
  handleSearchResultClick,
  currentPage,
  handleSendFriendRequest,
  handleViewProfile,
  searchFilter,
  handleFilterChange
}) => {
  const [showSloganBadge, setShowSloganBadge] = useState(false);
  // Friends system state
  const [incomingCount, setIncomingCount] = useState(0);
  const [friends, setFriends] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [presenceMap, setPresenceMap] = useState({});
  const [badgeBounce, setBadgeBounce] = useState(false);
  const prevIncomingRef = useRef(0);
  const esRef = useRef(null);
  const searchTimeoutRef = useRef(null);

  // Helper function to check if user is already a friend
  const isUserFriend = useCallback((userId) => {
    return friends.some(friend => friend.id === userId);
  }, [friends]);

  // Helper function to check if user account is suspended
  const isUserSuspended = useCallback((user) => {
    return user.account_status === 'suspended' || user.suspended === true;
  }, []);

  // Helper function to check if friend request is pending
  const isRequestPending = useCallback((userId) => {
    const pending = outgoingRequests.some(request => request.recipient_id === userId);
    console.log(`Checking pending for user ${userId}:`, { pending, outgoingRequests });
    return pending;
  }, [outgoingRequests]);

  useEffect(() => {
    const timer = setTimeout(() => setShowSloganBadge(true), SLOGAN_REVEAL_DELAY);
    return () => clearTimeout(timer);
  }, []);

  // Load initial friends and incoming request count
  const loadFriends = useCallback(async () => {
    setFriendsLoading(true);
    try {
      const res = await api.get('/friends/list');
      setFriends(res.data?.data || []);
    } catch (e) {
      console.warn('Failed to load friends', e);
    } finally {
      setFriendsLoading(false);
    }
  }, []);

  const loadIncoming = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const res = await api.get('/friends/requests/incoming');
      const list = res.data?.data || [];
      setIncomingCount(list.length);
    } catch (e) {
      console.warn('Failed to load incoming requests', e);
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  const loadOutgoingRequests = useCallback(async () => {
    try {
      const res = await api.get('/friends/requests/outgoing');
      console.log('Outgoing requests response:', res.data); // Debug log
      setOutgoingRequests(res.data?.data || []);
    } catch (e) {
      console.warn('Failed to load outgoing requests', e);
    }
  }, []);

  useEffect(() => {
    // initial loads
    loadFriends();
    loadIncoming();
    loadOutgoingRequests();

    // Setup Socket.IO (messages + presence) and SSE (friend events)
    try {
      socket.connect();
    } catch (e) { }

    // Socket presence updates
    const onPresence = (p) => {
      try {
        setPresenceMap(prev => ({ ...prev, [p.user_id]: p.status === 'online' }));
      } catch (e) { }
    };
    socket.on('presence:update', onPresence);

      // SSE for friend events (use API_URL + token) with auto-reconnect on token expiry
    const connectSSE = async () => {
      try {
        const token = await getValidToken();
        if (!token) {
          console.warn('No valid auth token available for SSE connection');
          return;
        }
        
        // Build SSE URL robustly: avoid duplicate `/api` if API_URL already contains it
        const base = (API_URL || '').replace(/\/$/, '');
        const esBase = base.endsWith('/api') ? `${base}` : `${base}/api`;
        const esUrl = `${esBase}/realtime/stream?token=${token}`;
        
        console.log('SSE connecting to', esUrl);
        const es = new EventSource(esUrl);
        esRef.current = es;

      const incHandler = (e) => {
        try {
          const data = JSON.parse(e.data);
          // handle types by event name
        } catch (err) { }
      };

      // Friend-specific events
      es.addEventListener('friend_request_sent', (e) => {
        const payload = JSON.parse(e.data || '{}');
        // incoming request only when target is me
        if (+payload.request?.recipient_id === +user.id) {
          setIncomingCount(n => {
            const next = n + 1;
            // bounce animation on increment
            setBadgeBounce(true);
            setTimeout(() => setBadgeBounce(false), 700);
            return next;
          });
        }
      });

      es.addEventListener('friend_request_accepted', (e) => {
        const payload = JSON.parse(e.data || '{}');
        // payload.users contains both user ids
        loadFriends();
        loadIncoming();
        loadOutgoingRequests();
      });

      es.addEventListener('friend_request_rejected', (e) => {
        const payload = JSON.parse(e.data || '{}');
        // if I was the requester, decrement incoming? keep simple: reload incoming
        loadIncoming();
        loadOutgoingRequests();
      });

      es.addEventListener('friend_request_cancelled', (e) => {
        loadIncoming();
        loadOutgoingRequests();
      });

      es.addEventListener('friend_removed', (e) => {
        loadFriends();
      });

      // Generic presence via SSE (fallback) - keep presence map updated
      es.addEventListener('presence:update', (e) => {
        const payload = JSON.parse(e.data || '{}');
        setPresenceMap(prev => ({ ...prev, [payload.user_id]: payload.status === 'online' }));
      });

      es.onerror = async (error) => {
        console.warn('SSE error, checking if token expired:', error);
        // If we get a 401 error, the token likely expired
        if (error.target && error.target.readyState === EventSource.CLOSED) {
          console.log('SSE connection closed, attempting to reconnect with fresh token');
          // Close current connection
          if (esRef.current) {
            esRef.current.close();
            esRef.current = null;
          }
          // Try to reconnect with a fresh token after a short delay
          setTimeout(() => {
            connectSSE();
          }, 2000);
        }
      };

      return es; // Return the EventSource instance
    } catch (e) {
      console.warn('SSE init failed', e);
      return null;
    }
    };

    // Initial SSE connection
    connectSSE();

    return () => {
      try { socket.off('presence:update', onPresence); } catch (e) {}
      try { if (esRef.current) { esRef.current.close(); esRef.current = null; } } catch (e) {}
    };
  }, [loadFriends, loadIncoming, user.id]);

  return (
  <div className="w-full fixed top-0 left-0 right-0 z-50 backdrop-blur-lg bg-secondary-white/90 dark:bg-primary-black/90 border-b border-accent-neutralGray/20 shadow-lg transition-all duration-300 ease-in-out">
    <div className="w-full max-w-[2000px] mx-auto relative h-16">
      {/* Logo - Left Aligned */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-3 pr-5">
        <img
          src="/miu..hub.png"
          alt="MIU Hub Logo"
          className="h-14 w-auto"
        />
        <div className="relative min-h-[38px] sm:min-h-[40px] flex items-center">
          {!showSloganBadge && (
            <span className="miu-typewriter text-xs sm:text-sm font-semibold text-primary-red dark:text-secondary-white uppercase">
              Connecting MIU Community
            </span>
          )}
          {showSloganBadge && (
            <span className="text-xs sm:text-sm font-semibold text-primary-red dark:text-secondary-white uppercase">
              Connecting MIU Community
            </span>
          )}
        </div>
      </div>
      
      {/* Centered Search Bar - Only show on home page */}
      {currentPage === 'home' && (
        <div className="search-container absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-xl px-4">
          <div className="relative">
            {/* Toggle Button inside search bar */}
            <button
              onClick={handleFilterChange}
              className="absolute left-3 top-1/2 transform -translate-y-1/2 px-2 py-1 bg-transparent text-sm font-medium transition-all duration-300 flex items-center gap-1 hover:bg-primary-red/10 rounded-full group z-10"
              title={`Switch to ${searchFilter === 'posts' ? 'Users' : 'Posts'}`}
            >
              <span className="text-base transition-transform duration-300 group-hover:scale-110">
                {searchFilter === 'posts' ? '📝' : '👥'}
              </span>
            </button>
            
            {/* Search Input */}
            <FiSearch className="absolute right-3 top-1/2 transform -translate-y-1/2 text-accent-neutralGray" />
            <input
              id="navbar-search"
              name="navbarSearch"
              type="text"
              placeholder={`Search ${searchFilter}...`}
              className="w-full bg-secondary-white/5 backdrop-blur-sm border border-accent-neutralGray/20 rounded-full py-2 pl-12 pr-10 text-primary-black dark:text-secondary-white placeholder-accent-neutralGray focus:outline-none focus:ring-2 focus:ring-primary-red/50 focus:border-transparent transition-all duration-200"
              value={searchQuery}
              onChange={handleSearchChange}
              autoComplete="off"
              aria-label={`Search ${searchFilter}`}
            />
            {searchQuery && (
              <button
                onClick={clearSearch}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-accent-neutralGray hover:text-accent-neutralGray/80 transition-colors"
                aria-label="Clear search"
              >
                <FiX className="text-sm" />
              </button>
            )}
          </div>
          
          {/* Search Results Dropdown */}
          {showSearchResults && searchResults.length > 0 && (
            <div className="absolute left-0 right-0 mt-1 bg-secondary-white/90 dark:bg-primary-black/90 rounded-lg shadow-lg overflow-hidden z-50 max-h-96 overflow-y-auto">
              {searchResults.map((result, index) => {
                if (result.type === 'category') {
                  return (
                    <div
                      key={`${result.category}-${index}`}
                      className="px-4 py-2 bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                          {result.category}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded-full">
                          {result.count}
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={result.id}
                    className={`px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer border-b border-gray-100 dark:border-gray-800 last:border-0 ${
                      result.resultType === 'user' ? 'flex items-center justify-between' : ''
                    }`}
                    onClick={() => result.resultType === 'user' ? null : handleSearchResultClick(result)}
                  >
                    {result.resultType === 'post' ? (
                      <>
                        <div className="font-medium text-gray-900 dark:text-gray-100">{result.title}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{result.content}</div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center text-sm text-gray-600 dark:text-gray-300">
                            {result.display_name?.charAt(0) || 'U'}
                          </div>
                          <div>
                            <button
                              onClick={() => handleViewProfile(result.id)}
                              className="font-medium text-gray-900 dark:text-gray-100 hover:text-primary-red transition-colors text-left"
                              title="View profile"
                            >
                              {result.display_name || result.email}
                            </button>
                            <div className="text-xs text-gray-500 dark:text-gray-400">{result.email}</div>
                          </div>
                        </div>
                        {isUserFriend(result.id) ? (
                          <div className="flex items-center gap-1 px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-sm rounded-full">
                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                            <span className="font-medium">Friends</span>
                          </div>
                        ) : isUserSuspended(result) ? (
                          <div className="flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-sm rounded-full">
                            <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                            <span className="font-medium">Suspended</span>
                          </div>
                        ) : isRequestPending(result.id) ? (
                          <div className="flex items-center gap-1 px-3 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-sm rounded-full">
                            <div className="w-2 h-2 border-2 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="font-medium">Pending</span>
                          </div>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSendFriendRequest(result.id);
                            }}
                            className="px-3 py-1 bg-purple-500 text-white text-sm rounded hover:bg-purple-600 transition-colors"
                          >
                            Add Friend
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      
      {/* Navigation Buttons - Right Aligned */}
      <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
        <div className="flex items-center space-x-4 bg-secondary-white/5 backdrop-blur-sm px-4 py-1 rounded-full border border-accent-neutralGray/20">
          {/* Home Button */}
          <button
            onClick={(e) => {
              e.preventDefault();
              handleViewPost({ type: 'home' });
            }}
            className="flex items-center justify-center w-10 h-10 bg-primary-red/10 hover:bg-primary-red/20 hover:w-auto hover:px-4 hover:space-x-2 text-primary-red rounded-full font-medium transition-all duration-200 overflow-hidden group"
            aria-label="Home"
            title="Home"
          >
            <div className="w-8 h-8 rounded-full bg-primary-red/10 flex items-center justify-center text-primary-red flex-shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
              </svg>
            </div>
            <span className="w-0 opacity-0 group-hover:w-auto group-hover:opacity-100 group-hover:text-primary-red transition-all duration-200 whitespace-nowrap">
              Home
            </span>
          </button>

          {/* Messages Button */}
          <button
            onClick={(e) => {
              e.preventDefault();
              handleViewPost({ type: 'messages' });
            }}
            className="flex items-center justify-center w-10 h-10 bg-success/10 hover:bg-success/20 hover:w-auto hover:px-4 hover:space-x-2 text-success rounded-full font-medium transition-all duration-200 overflow-hidden group"
            aria-label="Messages"
            title="Messages"
          >
            <div className="w-8 h-8 rounded-full bg-success/10 flex items-center justify-center text-success flex-shrink-0">
              <FiMessageCircle className="text-lg" />
            </div>
            <span className="w-0 opacity-0 group-hover:w-auto group-hover:opacity-100 group-hover:text-success transition-all duration-200 whitespace-nowrap">
              Messages
            </span>
          </button>

          {/* Create Post Button */}
          <button
            onClick={() => handleViewPost({ type: 'create' })}
            className="flex items-center justify-center w-10 h-10 bg-accent-lightRed/10 hover:bg-accent-lightRed/20 hover:w-auto hover:px-4 hover:space-x-2 text-accent-lightRed rounded-full font-medium transition-all duration-200 overflow-hidden group"
            aria-label="Create new post"
            title="Create post"
          >
            <FiPlus className="text-accent-lightRed text-lg flex-shrink-0" />
            <span className="w-0 opacity-0 group-hover:w-auto group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
              Create
            </span>
          </button>
          
          {/* Notification Button with Friend Requests */}
          <button
            onClick={(e) => { e.preventDefault(); setShowRequestsModal(true); }}
            className="flex items-center justify-center w-10 h-10 bg-warning/10 hover:bg-warning/20 hover:w-auto hover:px-4 hover:space-x-2 text-warning rounded-full font-medium transition-all duration-200 overflow-hidden group"
            aria-label="Notifications"
            title="Notifications"
          >
            <div className="w-8 h-8 rounded-full bg-warning/10 flex items-center justify-center text-warning flex-shrink-0 relative">
              <FiBell className="text-lg" />
              {incomingCount > 0 && (
                <span className={`absolute -top-1 -right-1 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-semibold text-white bg-red-500 rounded-full ${badgeBounce ? 'animate-bounce' : ''}`}>
                  {incomingCount}
                </span>
              )}
            </div>
            <span className="w-0 opacity-0 group-hover:w-auto group-hover:opacity-100 group-hover:text-warning transition-all duration-200 whitespace-nowrap">
              Notifications
            </span>
          </button>

          {/* Profile Button */}
          <button
            onClick={(e) => {
              e.preventDefault();
              handleViewPost({ type: 'profile' });
            }}
            className="flex items-center justify-center w-10 h-10 bg-info/10 hover:bg-info/20 hover:w-auto hover:px-4 hover:space-x-2 text-info rounded-full font-medium transition-all duration-200 overflow-hidden group"
            aria-label="Profile"
            title="Profile"
          >
            <div className="w-8 h-8 rounded-full bg-info/10 flex items-center justify-center text-info font-bold flex-shrink-0">
              {user?.displayName?.charAt(0) || 'U'}
            </div>
            <span className="w-0 opacity-0 group-hover:w-auto group-hover:opacity-100 group-hover:text-info transition-all duration-200 whitespace-nowrap">
              Profile
            </span>
          </button>

          {/* Logout Button */}
          <button
            onClick={(e) => {
              e.preventDefault();
              handleLogout();
            }}
            className="flex items-center justify-center w-10 h-10 bg-error/10 hover:bg-error/20 hover:w-auto hover:px-4 hover:space-x-2 text-error rounded-full font-medium transition-all duration-200 overflow-hidden group"
            aria-label="Sign out"
            title="Sign out"
          >
            <div className="w-8 h-8 rounded-full bg-error/10 flex items-center justify-center text-error flex-shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </div>
            <span className="w-0 opacity-0 group-hover:w-auto group-hover:opacity-100 group-hover:text-error transition-all duration-200 whitespace-nowrap">
              Sign out
            </span>
          </button>
          </div>

        {/* Hidden Friends trigger: keeps original onClick logic for opening the Friends modal */}
        <button
          type="button"
          data-friends-nav-btn="true"
          onClick={(e) => { e.preventDefault(); setShowFriendsModal(true); }}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        >
        </button>

        {/* Hidden Add Friend trigger: keeps original onClick logic for opening the Add Friend modal */}
        <button
          type="button"
          data-add-friend-btn="true"
          onClick={(e) => { e.preventDefault(); setShowAddModal(true); }}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        >
        </button>

        {/* Friends Modals */}
        {showRequestsModal && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/40">
            <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/90 backdrop-blur-xl shadow-2xl p-6 relative mt-40">
              <button
                type="button"
                aria-label="Close friend requests"
                onClick={() => setShowRequestsModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 transition"
              >
                <FiX size={18} />
              </button>
              <div className="pr-8">
                <p className="text-sm uppercase tracking-[0.3em] text-gray-400">Social</p>
                <h3 className="text-2xl font-semibold text-gray-900 mt-1">Friend Requests</h3>
                <p className="text-sm text-gray-500">Respond to invitations waiting for you.</p>
              </div>
              <div className="mt-6 max-h-80 overflow-y-auto custom-scrollbar pr-2">
                {requestsLoading ? (
                  <div className="text-center py-10 text-gray-500">Loading requests...</div>
                ) : (
                  <RequestsList onClose={() => { setShowRequestsModal(false); loadIncoming(); loadFriends(); }} />
                )}
              </div>
            </div>
          </div>
        )}

        {showFriendsModal && (
          <div className="fixed inset-0 z-60 flex items-end md:items-center justify-center p-4 bg-black/40">
            <div className="w-full max-w-2xl rounded-3xl border border-white/20 bg-white/95 backdrop-blur-xl shadow-2xl p-6 relative translate-y-4 md:translate-y-60">
              <button
                type="button"
                aria-label="Close friends list"
                onClick={() => setShowFriendsModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 transition"
              >
                <FiX size={18} />
              </button>
              <div className="pr-8">
                <p className="text-sm uppercase tracking-[0.3em] text-gray-400">Connections</p>
                <h3 className="text-2xl font-semibold text-gray-900 mt-1">Your Friends</h3>
                <p className="text-sm text-gray-500">See who’s online and start a conversation.</p>
              </div>
              <div className="mt-6 max-h-96 overflow-y-auto custom-scrollbar pr-2">
                {friendsLoading ? (
                  <div className="text-center py-10 text-gray-500">Loading friends...</div>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {friends.map(f => (
                      <li key={f.id} className="flex items-center justify-between py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-red-500 to-red-300 text-white flex items-center justify-center font-semibold text-lg">
                            {f.display_name?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div>
                            <div className="font-semibold text-gray-900">{f.display_name}</div>
                            <div className="text-xs text-gray-500">{f.email}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                              presenceMap[f.id] ? 'bg-green-50 text-green-600' : 'bg-gray-50 text-gray-500'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${presenceMap[f.id] ? 'bg-green-500' : 'bg-gray-400'}`} />
                            {presenceMap[f.id] ? 'Online' : 'Offline'}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {showAddModal && (
          <div className="fixed inset-0 z-60 flex items-start justify-center p-4 bg-black/40">
            <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/95 backdrop-blur-xl shadow-2xl p-6 relative -mt-19">
              <button
                type="button"
                aria-label="Close add friend modal"
                onClick={() => setShowAddModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 transition"
              >
                <FiX size={18} />
              </button>
              <div className="pr-8">
                <p className="text-sm uppercase tracking-[0.3em] text-gray-400">Discovery</p>
                <h3 className="text-2xl ergo font-semibold text-gray-900 mt-1">Find Friends</h3>
                <p className="text-sm text-gray-500">Search by name or email and send an invite.</p>
              </div>
              <div className="mt-6">
                <AddFriendBox onAdded={() => { setShowAddModal(false); loadIncoming(); loadFriends(); }} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
  );
});

/**
 * RequestsList Component (inside app.jsx for modularity)
 */
function RequestsList({ onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await api.get('/friends/requests/incoming');
        if (!mounted) return;
        setItems(res.data?.data || []);
      } catch (e) {
        console.warn('Failed to load incoming', e);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  async function accept(id) {
    try {
      await api.post(`/friends/request/${id}/accept`);
      setItems(prev => prev.filter(i => i.id !== id));
    } catch (e) {
      console.error('Accept failed', e);
      alert('Failed to accept request');
    }
  }

  async function reject(id) {
    try {
      await api.post(`/friends/request/${id}/reject`);
      setItems(prev => prev.filter(i => i.id !== id));
    } catch (e) {
      console.error('Reject failed', e);
      alert('Failed to reject request');
    }
  }

  if (loading) return <div className="text-center py-6">Loading...</div>;
  if (!items.length) return <div className="text-center py-6">No incoming requests</div>;

  return (
    <div>
      {items.map(r => (
        <div key={r.id} className="flex items-center justify-between p-2 border-b">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">{r.display_name?.charAt(0) || 'U'}</div>
            <div>
              <div className="font-medium">{r.display_name}</div>
              <div className="text-xs text-gray-500">{r.email}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => accept(r.id)} className="px-3 py-1 bg-green-500 text-white rounded">Accept</button>
            <button onClick={() => reject(r.id)} className="px-3 py-1 bg-gray-200 rounded">Reject</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function AddFriendBox({ onAdded }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [friendshipStatuses, setFriendshipStatuses] = useState({});
  const debounceRef = useRef(null);

  useEffect(() => {
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, []);

  function doSearch(q) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (!q.trim() || q.trim().length < 2) { 
        setResults([]); 
        setLoading(false);
        return; 
      }
      setLoading(true);
      try {
        const res = await api.get(`/search/users?q=${encodeURIComponent(q.trim())}`);
        console.log('Search response:', res.data); // Debug log
        
        // Handle different response formats
        let users = [];
        if (Array.isArray(res.data)) {
          users = res.data;
        } else if (res.data && Array.isArray(res.data.data)) {
          users = res.data.data;
        } else if (res.data && res.data.success && Array.isArray(res.data.data)) {
          users = res.data.data;
        }
        
        console.log('Processed users:', users);
        setResults(users);
        
        // Check friendship status for each user
        users.forEach(async (user) => {
          try {
            const statusResponse = await api.get(`/friends/status/${user.id}`);
            const status = statusResponse.data?.data?.status;
            setFriendshipStatuses(prev => ({ ...prev, [user.id]: status }));
          } catch (e) {
            console.warn(`Failed to check friendship status for ${user.id}:`, e);
            setFriendshipStatuses(prev => ({ ...prev, [user.id]: 'none' }));
          }
        });
      } catch (e) {
        console.warn('User search failed', e);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
  }

  async function sendRequest(userId) {
    try {
      await api.post('/friends/request', { recipient_id: userId });
      alert('Friend request sent successfully!');
      if (onAdded) onAdded();
      // Clear search after successful request
      setQuery('');
      setResults([]);
    } catch (e) {
      console.error('Send request failed', e);
      const errorMsg = e.response?.data?.error || e.response?.data?.message || 'Failed to send friend request';
      
      // Handle specific friendship status responses from server
      if (errorMsg.toLowerCase().includes('already friends') || errorMsg.toLowerCase().includes('friendship exists')) {
        alert('You are already friends with this person');
      } else if (errorMsg.toLowerCase().includes('request already sent') || errorMsg.toLowerCase().includes('pending')) {
        alert('Friend request already sent');
      } else {
        alert(`Error: ${errorMsg}`);
      }
    }
  }

  return (
    <div>
      <div className="mb-3">
        <div className="relative">
          <input 
            id="friend-search"
            name="friendSearch"
            value={query} 
            onChange={(e) => { setQuery(e.target.value); doSearch(e.target.value); }} 
            placeholder="Search by name or email (min. 2 characters)" 
            className={`w-full px-3 py-2 pr-10 border rounded transition-colors ${
              loading ? 'border-blue-400 bg-blue-50' : 'border-gray-300'
            }`} 
          />
          {loading && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          )}
        </div>
        {query.trim() && query.trim().length < 2 && (
          <div className="text-xs text-gray-500 mt-1">Please enter at least 2 characters</div>
        )}
      </div>
      <div className="max-h-64 overflow-y-auto">
        {loading && <div className="text-center py-4">Searching...</div>}
        {!loading && query.trim() && results.length === 0 && (
          <div className="text-center py-4 text-gray-500">
            <div className="text-sm">No users found for "{query}"</div>
            <div className="text-xs mt-1">Try a different search term</div>
          </div>
        )}
        {!loading && !query.trim() && (
          <div className="text-center py-4 text-gray-400 text-sm">
            Type at least 2 characters to search
          </div>
        )}
        {results.map(u => {
          const status = friendshipStatuses[u.id] || 'none';
          return (
            <div key={u.id || u.email} className="flex items-center justify-between p-2 border-b hover:bg-gray-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">{u.display_name?.charAt(0) || 'U'}</div>
                <div>
                  <div className="font-medium">{u.display_name || u.email}</div>
                  <div className="text-xs text-gray-500">{u.email}</div>
                </div>
              </div>
              <div>
                {status === 'friend' ? (
                  <button disabled className="px-3 py-1 bg-green-500 text-white rounded cursor-not-allowed">
                    Friends
                  </button>
                ) : status === 'pending_sent' ? (
                  <button disabled className="px-3 py-1 bg-yellow-500 text-white rounded cursor-not-allowed">
                    Request Sent
                  </button>
                ) : status === 'pending_received' ? (
                  <button disabled className="px-3 py-1 bg-blue-500 text-white rounded cursor-not-allowed">
                    Request Received
                  </button>
                ) : (
                  <button onClick={() => sendRequest(u.id)} className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors">
                    Add
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Main App Component — matches MySQL backend structure (miu_hub.sql)
 */
export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('home');
  const [selectedPost, setSelectedPost] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchFilter, setSearchFilter] = useState('posts'); // 'posts', 'users'
  const [targetUserId, setTargetUserId] = useState(null);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showLogoIntro, setShowLogoIntro] = useState(true);
  const searchTimeoutRef = useRef(null);

  // Load outgoing requests function
  const loadOutgoingRequests = useCallback(async () => {
    try {
      const res = await api.get('/friends/requests/outgoing');
      console.log('Outgoing requests response:', res.data);
      // Note: This will update the Navbar's outgoingRequests state via its own loadOutgoingRequests
    } catch (e) {
      console.warn('Failed to load outgoing requests', e);
    }
  }, []);

  // Handle view user profile
  const handleViewProfile = useCallback((userId) => {
    setTargetUserId(userId);
    setPage('profile');
    // Clear search when navigating to profile
    setSearchQuery('');
    setSearchResults([]);
    setShowSearchResults(false);
  }, []);

  /**
   * Initialization on mount
   */
  useEffect(() => {
    // Restore JWT token (if stored)
    loadLocalToken();

    // Check for profile URL navigation
    const path = window.location.pathname;
    if (path.startsWith('/profile/')) {
      const userId = path.split('/')[2];
      if (userId) {
        setTargetUserId(userId);
        setPage('profile');
      }
    }

    try {
      const rawUser = localStorage.getItem('miu_user');

      if (rawUser && rawUser !== 'undefined' && rawUser !== 'null') {
        const parsed = JSON.parse(rawUser);
        if (parsed && typeof parsed === 'object' && parsed.id) {
          setUser(parsed);
          setShowLogoIntro(false);
        } else {
          console.warn('⚠️ Invalid miu_user structure in localStorage, clearing...');
          localStorage.removeItem('miu_user');
        }
      } else {
        localStorage.removeItem('miu_user');
      }
    } catch (err) {
      console.error('❌ Failed to parse miu_user from localStorage:', err);
      localStorage.removeItem('miu_user');
    }

    // Check for password reset token in URL
    const params = new URLSearchParams(window.location.search);
    if (params.has('reset_token')) {
      setShowResetPassword(true);
      setShowLogoIntro(false);
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  /**
   * Handle successful login
   */
  const handleLogin = useCallback((userData, token) => {
    setUser(userData);
    setAuthToken(token);
    localStorage.setItem('miu_user', JSON.stringify(userData));
    setPage('home');
  }, []);

  /**
   * Handle show reset password
   */
  const handleShowResetPassword = useCallback(() => {
    setShowResetPassword(true);
  }, []);

  /**
   * Handle logout
   */
  const handleLogout = useCallback(() => {
    localStorage.removeItem('miu_user');
    setUser(null);
    setPage('login');
  }, []);

  /**
   * Handle successful password reset
   */
  const handleResetPasswordSuccess = useCallback(() => {
    setShowResetPassword(false);
    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

  /**
   * Post navigation
   */
  // Debounced search function for posts and users
  const handleSearch = useCallback(async (query) => {
    if (!query.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    try {
      setIsSearching(true);
      
      let posts = [];
      let users = [];
      
      // Search based on active filter - only posts or users, not both
      if (searchFilter === 'posts') {
        const postsResponse = await api.get(`/search?q=${encodeURIComponent(query)}`);
        posts = postsResponse.data || [];
      } else if (searchFilter === 'users') {
        const usersResponse = await api.get(`/search/users?q=${encodeURIComponent(query)}`);
        users = usersResponse.data || [];
      }
      
      // Group results by type with category headers
      const combinedResults = [];
      
      if (posts.length > 0) {
        combinedResults.push({ type: 'category', category: 'Posts', count: posts.length });
        combinedResults.push(...posts.map(post => ({ ...post, resultType: 'post' })));
      }
      
      if (users.length > 0) {
        combinedResults.push({ type: 'category', category: 'Users', count: users.length });
        combinedResults.push(...users.map(user => ({ ...user, resultType: 'user' })));
      }
      
      setSearchResults(combinedResults);
      setShowSearchResults(true);
    } catch (error) {
      console.error('Error searching:', error);
      setSearchResults([]);
      setShowSearchResults(false);
    } finally {
      setIsSearching(false);
    }
  }, [searchFilter]);

  // Update search query with debounce
  const handleSearchChange = useCallback((e) => {
    const query = e.target.value;
    setSearchQuery(query);
    
    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    // Set new timeout for search
    if (query.trim()) {
      searchTimeoutRef.current = setTimeout(() => {
        handleSearch(query);
      }, 300); // 300ms debounce
    } else {
      setSearchResults([]);
      setShowSearchResults(false);
    }
  }, [handleSearch]);

  // Clear search
  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setSearchResults([]);
    setShowSearchResults(false);
  }, []);

  const handleViewPost = useCallback((post) => {
    if (!post) return;
    
    switch (post.type) {
      case 'home':
        setPage('home');
        setSelectedPost(null);
        setTargetUserId(null);
        break;
      case 'create':
        setPage('create');
        setTargetUserId(null);
        break;
      case 'profile':
        setPage('profile');
        setTargetUserId(post.userId || null);
        break;
      case 'messages':
        setPage('messages');
        setTargetUserId(null);
        break;
      default:
        setSelectedPost(post);
        setPage('postDetail');
        setTargetUserId(null);
    }
  }, []);

  const handleBackHome = useCallback(() => {
    setSelectedPost(null);
    setPage('home');
  }, []);

  // Handle search result click
  const handleSearchResultClick = useCallback((post) => {
    // Navigate to the post detail view
    handleViewPost({ 
      id: post.id,
      title: post.title,
      type: 'postDetail'
    });
    setShowSearchResults(false);
    setSearchQuery('');
  }, [handleViewPost]);

  // Handle send friend request from navbar search
  const handleSendFriendRequest = useCallback(async (userId) => {
    try {
      await api.post('/friends/request', { recipient_id: userId });
      alert('Friend request sent successfully!');
      // Refresh outgoing requests to update pending status
      loadOutgoingRequests();
      // Clear search after successful request
      setSearchQuery('');
      setSearchResults([]);
      setShowSearchResults(false);
    } catch (e) {
      console.error('Send request failed', e);
      const errorMsg = e.response?.data?.error || e.response?.data?.message || 'Failed to send friend request';
      alert(`Error: ${errorMsg}`);
    }
  }, [loadOutgoingRequests]);
  const handleFilterChange = useCallback(() => {
    const newFilter = searchFilter === 'posts' ? 'users' : 'posts';
    setSearchFilter(newFilter);
    // Clear current search when filter changes
    setSearchQuery('');
    setSearchResults([]);
    setShowSearchResults(false);
  }, [searchFilter]);

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      const searchContainer = document.querySelector('.search-container');
      if (searchContainer && !searchContainer.contains(event.target)) {
        setShowSearchResults(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // If showing reset password form
  if (showResetPassword) {
    return (
      <Suspense fallback={null}>
        <ResetPassword
          onSuccess={handleResetPasswordSuccess}
          onBackToLogin={() => setShowResetPassword(false)}
        />
      </Suspense>
    );
  }

  // If user is not logged in, show either logo intro or login
  if (!user) {
    return (
      <AnimatePresence mode="wait">
        {showLogoIntro ? (
          <LogoIntro onComplete={() => setShowLogoIntro(false)} />
        ) : (
          <Suspense fallback={null}>
            <Login
              onLogin={handleLogin}
              onShowResetPassword={handleShowResetPassword}
            />
          </Suspense>
        )}
      </AnimatePresence>
    );
  }

  if (user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'moderator') {
    return (
      <Suspense fallback={null}>
        <AdminDashboard user={user} onLogout={handleLogout} />
      </Suspense>
    );
  }

  // Main authenticated app layout
  return (
    <Suspense fallback={null}>
      <div className="min-h-screen bg-gray-50">
        {/* Toast Notifications */}
        <Toast />

        {/* Offline Status Indicator */}
        <OfflineStatus />

        {/* Navbar */}
        <Navbar
          user={user}
          searchQuery={searchQuery}
          isSearching={isSearching}
          showSearchResults={showSearchResults}
          searchResults={searchResults}
          handleSearchChange={handleSearchChange}
          clearSearch={clearSearch}
          handleViewPost={handleViewPost}
          handleLogout={handleLogout}
          handleSearchResultClick={handleSearchResultClick}
          currentPage={page}
          handleSendFriendRequest={handleSendFriendRequest}
          handleViewProfile={handleViewProfile}
          searchFilter={searchFilter}
          handleFilterChange={handleFilterChange}
        />

        {/* Main Content */}
        <div className="relative z-10 flex-grow">
          <main className="container mx-auto px-4 pt-28 pb-8">
            <AnimatePresence mode="wait">
              {page === 'home' && (
                <motion.div
                  key="home"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                >
                  <Home 
                    user={user} 
                    searchQuery={searchFilter === 'posts' ? searchQuery : ''} 
                    onViewPost={handleViewPost} 
                  />
                </motion.div>
              )}

              {page === 'create' && (
                <motion.div
                  key="create"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                >
                  <CreatePost onCreated={handleBackHome} />
                </motion.div>
              )}

              {page === 'messages' && (
                <motion.div
                  key="messages"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                >
                  <Messages onViewPost={handleViewPost} />
                </motion.div>
              )}

              {page === 'profile' && (
                <motion.div
                  key="profile"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                >
                  <Profile user={user} setPage={setPage} targetUserId={targetUserId} />
                </motion.div>
              )}

              {page === 'postDetail' && selectedPost && (
                <motion.div
                  key="postDetail"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                >
                  <PostDetail post={selectedPost} onBack={handleBackHome} />
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        </div>
      </div>
    </Suspense>
  );
}