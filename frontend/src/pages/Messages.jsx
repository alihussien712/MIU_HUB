import React, { useEffect, useState, useRef } from 'react';
import client from '../api/api.js';
import socket from '../realtime/socket.js';
import Avatar from '../components/Avatar';
import '../styles/animations.css';
import EmojiPicker from 'emoji-picker-react';
import useAuthStore from '../store/authStore';

export default function Messages({ onViewPost }) {
  const [recents, setRecents] = useState([]);
  const [peer, setPeer] = useState(null);
  const [thread, setThread] = useState([]);
  const [msg, setMsg] = useState('');
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const messagesEndRef = useRef(null);
  const { user: currentUser } = useAuthStore();

  // Handle emoji selection
  const handleEmojiClick = (emojiData) => {
    setMsg(prevMsg => prevMsg + emojiData.emoji);
    setShowEmojiPicker(false);
  };

  // Close emoji picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showEmojiPicker && !event.target.closest('.emoji-picker-container')) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showEmojiPicker]);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      // console.log('🔄 Scrolling to bottom...');
      // Use requestAnimationFrame for better reliability
      requestAnimationFrame(() => {
        try {
          messagesEndRef.current.scrollIntoView({
            behavior: "smooth",
            block: "end",
            inline: "nearest"
          });
          // Fallback: use direct scroll if smooth scroll doesn't work
          setTimeout(() => {
            if (messagesEndRef.current) {
              messagesEndRef.current.scrollIntoView(false);
            }
          }, 300);
        } catch (error) {
          console.error('Scroll error:', error);
        }
      });
    } else {
      // console.log('❌ messagesEndRef not available for scrolling');
    }
  };

  useEffect(() => {
    if (peer && thread.length > 0) {
      // Scroll to bottom when opening a conversation
      // console.log('🔄 Opening conversation, scrolling to bottom...');
      setTimeout(() => scrollToBottom(), 100);
    }
  }, [peer, thread]);

  const me = JSON.parse(localStorage.getItem('miu_user') || 'null');
  // Compare ids as NUMBERS everywhere: an account that has just registered stores its id as a string,
  // and strict equality against the numeric ids from the API made every message look 'received'.
  const meId = Number(me?.id ?? currentUser?.id);
  const isMine = (m) => Number(m.from_user) === meId;

  const handleProfileClick = (userId) => {
    if (!userId || !onViewPost) return;
    onViewPost({ type: 'profile', userId });
  };

  // Helper function to format timestamps
  const formatTimestamp = (timestamp) => {
    const now = new Date();
    const messageDate = new Date(Number(timestamp) * 1000);
    const diffMs = now - messageDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return messageDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };


  useEffect(() => {
    if (me) {
      loadRecents();
      // initialize realtime connection
      try {
        socket.connect();
        socket.on('message', handleIncomingMessage);
        socket.on('presence:update', handlePresenceUpdate);
      } catch (e) { console.warn('Socket init failed', e); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      try {
        socket.off('message', handleIncomingMessage);
        socket.off('presence:update', handlePresenceUpdate);
      } catch (e) { }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handlePresenceUpdate(payload) {
    try {
      // update recents presence indicator if present
      const uid = payload.user_id;
      setRecents(prev => prev.map(r => (r.id === uid ? { ...r, is_online: payload.status === 'online' } : r)));
    } catch (e) { }
  }

  function handleIncomingMessage(msg) {
    try {
      // msg fields: id, from_user, to_user, content, is_read, created_at
      const meId = Number(me?.id ?? currentUser?.id);
      const otherId = Number(msg.from_user) === meId ? Number(msg.to_user) : Number(msg.from_user);

      // Update recents: move or update preview
      setRecents(prev => {
        const existing = prev.find(p => p.id === otherId);
        const updated = prev.filter(p => p.id !== otherId);
        const conv = existing ? { ...existing, content: msg.content, created_at: msg.created_at } : { id: otherId, name: msg.from_name || msg.to_name || 'User', content: msg.content, created_at: msg.created_at };
        // mark as unread if incoming
        if (Number(msg.to_user) === meId) conv.hasUnread = true;
        return [conv, ...updated];
      });

      // If open thread with this peer, append if not duplicate
      if (peer && Number(peer.id) === Number(otherId)) {
        setThread(prev => {
          const exists = prev.some(m => String(m.id) === String(msg.id));
          if (exists) return prev;
          const next = [...prev, msg].sort((a,b)=> Number(a.created_at)-Number(b.created_at));
          setTimeout(() => scrollToBottom(), 50);
          return next;
        });
      }
    } catch (e) {
      console.error('Error handling incoming message', e);
    }
  }


  async function loadRecents() {
    try {
      // console.log('Loading conversations...');
      const res = await client.get('/messages');
      const data = res.data;
      console.log('Messages API response:', data);

      // Handle authentication error
      if (data && typeof data === 'object' && data.error === 'Authentication required') {
        // console.log('Authentication required - redirecting to login');
        alert('Please login to access messages');
        window.location.href = '/login';
        return;
      }

      if (!data || !Array.isArray(data)) {
        // console.log('No conversation data received or not an array:', typeof data, data);
        setRecents([]);
        return;
      }
      // Enhanced conversation grouping with unread status
      const conversations = {};
      data.forEach(msg => {
        // The server already says who the other person is (other_user_id); only fall back to our own computation.
        const otherId = Number(msg.other_user_id ?? (Number(msg.from_user) === meId ? msg.to_user : msg.from_user));
        const otherName = Number(msg.from_user) === meId ? msg.to_name : msg.from_name;

        if (otherId && otherId !== meId && otherName) {
          // If we haven't seen this conversation or this message is newer, update it
          if (!conversations[otherId] || msg.created_at > conversations[otherId].created_at) {
            conversations[otherId] = {
              id: otherId,
              name: otherName,
              avatar: msg.other_user_avatar,
              content: msg.content,
              created_at: msg.created_at,
              is_read: msg.is_read,
              from_user: msg.from_user,
              to_user: msg.to_user
            };
          }
          // Track unread status
          if (Number(msg.to_user) === meId && Number(msg.is_read) === 0) {
            conversations[otherId].hasUnread = true;
          }
        }
      });

      const result = Object.values(conversations);
      console.log('Processed conversations with avatars:', result);
      setRecents(result);
      } catch (error) {
        console.error('Failed to load conversations:', error);
        if (error.response?.status === 401) {
          // console.log('Authentication failed - redirecting to login');
        alert('Please login to access messages');
        window.location.href = '/login';
      } else {
        setRecents([]);
      }
    }
  }

  async function searchUsers() {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      // console.log('Searching for:', searchQuery);
      const res = await client.get(`/search/users?q=${encodeURIComponent(searchQuery)}`);
      // console.log('Search response:', res.data);

      const data = res.data;

      // Handle authentication error
      if (data && typeof data === 'object' && data.error === 'Authentication required') {
        // console.log('Authentication required - redirecting to login');
        alert('Please login to search users');
        window.location.href = '/login';
        return;
      }

      if (Array.isArray(data)) {
        setSearchResults(data);
      } else {
        console.error('Search returned non-array data:', typeof data, data);
        setSearchResults([]);
      }
      } catch (error) {
        console.error('Search failed:', error);
        if (error.response?.status === 401) {
          // console.log('Authentication failed - redirecting to login');
        alert('Please login to search users');
        window.location.href = '/login';
      } else {
        setSearchResults([]);
      }
    }
  }

  useEffect(() => {
    if (!showUserSearch) {
      return;
    }

    // Debounce user search to reduce request volume while typing
    const handle = setTimeout(() => {
      if (searchQuery.trim()) {
        searchUsers();
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => {
      clearTimeout(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showUserSearch, searchQuery]);

  function startConversationWith(user) {
    if (!user || !user.id) {
      console.warn('startConversationWith: invalid user', user);
      return;
    }
    
    // Clear unread indicators for this conversation if it exists
    setRecents(prev => prev.map(conv => 
      conv.id === user.id 
        ? { ...conv, hasUnread: false, unread_count: 0 }
        : conv
    ));
    
    // Mark messages as read on backend
    markMessagesAsRead(user.id);
    
    setPeer({ 
      id: user.id, 
      name: user.name ?? user.display_name ?? 'User',
      avatar: user.avatar 
    });

    // Immediately load the thread to ensure chat opens reliably
    // (this complements the useEffect that listens to peer)
    loadThread(user.id).then(() => {
      setTimeout(() => scrollToBottom(), 150);
    }).catch(err => {
      console.warn('Failed to load thread on startConversationWith:', err);
    });
  }

  // Function to mark messages as read for a specific conversation
  async function markMessagesAsRead(userId) {
    try {
      await client.put('/messages/mark-read', { 
        other_user_id: userId 
      });
      console.log('Marked messages as read for user:', userId);
      // Reload conversations to reflect updated read state
      loadRecents();
    } catch (error) {
      console.warn('Failed to mark messages as read:', error);
    }
  }

  function openPeerFromRecent(conversation) {
    if (!conversation || !conversation.id) {
      console.warn('openPeerFromRecent: invalid conversation', conversation);
      return;
    }
    
    // Clear unread indicators for this conversation
    setRecents(prev => prev.map(conv => 
      conv.id === conversation.id 
        ? { ...conv, hasUnread: false, unread_count: 0 }
        : conv
    ));
    
    // Mark messages as read on backend
    markMessagesAsRead(conversation.id);
    
    setPeer({ 
      id: conversation.id, 
      name: conversation.name ?? 'User',
      avatar: conversation.avatar 
    });
    // We rely on the peer effect to load the thread (and it will)
  }

  useEffect(() => {
    if (peer) {
      loadThread(peer.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peer]);

  async function loadThread(otherId) {
    try {
      const res = await client.get(`/messages/thread/${otherId}`);
      const data = res.data;

      // Handle authentication error
      if (data && typeof data === 'object' && data.error === 'Authentication required') {
        // console.log('Authentication required - redirecting to login');
        alert('Please login to view messages');
        window.location.href = '/login';
        return;
      }

      // Sort messages by timestamp (oldest first for WhatsApp-style chat)
      const sortedData = Array.isArray(data)
        ? data.sort((a, b) => Number(a.created_at) - Number(b.created_at))
        : [];
      // console.log('Raw message data:', (data || []).map(m => ({ id: m.id, content: m.content, timestamp: m.created_at })));
      // console.log('Sorted messages (oldest first):', sortedData.map(m => ({ id: m.id, content: m.content, timestamp: m.created_at })));
      setThread(sortedData);

      // attempt to scroll to bottom after thread set
      setTimeout(() => scrollToBottom(), 150);
      } catch (error) {
        console.error('Failed to load thread:', error);
        if (error.response?.status === 401) {
          // console.log('Authentication failed - redirecting to login');
        alert('Please login to view messages');
        window.location.href = '/login';
      } else {
        setThread([]);
      }
    }
  }

  async function send() {
    if (!msg.trim() || !peer?.id) return;

    // Create a temporary message object for optimistic UI update
    const tempId = 'temp-' + Date.now();
    const tempMsg = {
      id: tempId,
      from_user: currentUser?.id,
      to_user: peer.id,
      content: msg.trim(),
      created_at: Math.floor(Date.now() / 1000),
      is_read: 0,
      from_name: 'You',
      to_name: peer.name
    };

    // Add the temporary message to the thread
    setThread(prev => [...prev, tempMsg]);
    setMsg(''); // Clear the input field
    setTimeout(() => scrollToBottom(), 50);

    try {
      const res = await client.post('/messages', { 
        to_user: peer.id, 
        content: msg.trim() 
      });
      // server will notify via socket with real message; to be safe refresh recents/thread
      loadRecents();
      // loadThread will fetch canonical messages (dedupe will prevent duplicates by id)
      loadThread(peer.id);
    } catch (error) {
      // remove optimistic message on failure
      setThread(prev => prev.filter(m => m.id !== tempId));
      setMsg(content); // Restore message on error
      console.error('Failed to send message:', error);
      if (error.response?.status === 401) {
        alert('Please login to send messages');
        window.location.href = '/login';
      } else if (error.response?.status === 403) {
        // Handle suspended user error
        const errorData = error.response.data;
        if (errorData?.error?.includes('suspended')) {
          alert(errorData.reason || 'Cannot send message to this user - account is suspended');
        } else {
          alert('Access denied');
        }
      } else {
        alert('Failed to send message');
      }
    }
  }

  if (!me) {
    return (
      <div className="max-w-6xl mx-auto bg-white rounded-lg shadow-lg overflow-hidden animate-fade-in p-8">
        <div className="text-center text-gray-500">
          <div className="text-6xl mb-4">🔒</div>
          <h3 className="text-xl font-semibold mb-2">Authentication Required</h3>
          <p className="mb-4">Please login to access your messages.</p>
          <button
            onClick={() => window.location.href = '/login'}
            className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto bg-white rounded-2xl shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden animate-fade-in border border-gray-200/60">
      <div className="flex h-[600px] bg-white">
        {/* Left sidebar - Conversations */}
        <div className="w-full md:w-[350px] bg-white border-r border-gray-200/60 flex flex-col">
          <div className="p-4 border-b border-gray-200/60 bg-gradient-to-r from-white/80 to-gray-50/60 sticky top-0 z-10">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xl font-bold text-gray-800">Messages</h3>
              <button
                onClick={() => setShowUserSearch(!showUserSearch)}
                className="bg-gradient-to-r from-primary-red to-rose-600 hover:from-primary-red/90 hover:to-rose-600/90 text-white px-4 py-2 rounded-full text-sm font-medium shadow-md hover:shadow-lg transform transition-all hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-primary-red/40 focus:ring-opacity-50 flex items-center"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                New Chat
              </button>
            </div>
            {showUserSearch && (
              <div className="mb-3 relative transition-all duration-300 transform">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    id="user-search-input"
                    name="userSearch"
                    type="text"
                    placeholder="Search users..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border-0 bg-gray-100/60 rounded-full text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-red/40 focus:bg-white transition-all duration-200 shadow-sm"
                    autoComplete="off"
                  />
                </div>
                
                {searchResults.length > 0 && (
                  <div className="absolute z-10 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-2xl max-h-80 overflow-auto left-0 scrollbar-thin">
                    {searchResults.map((user, index) => (
                      <div 
                        key={user.id}
                        className={`px-4 py-3 flex items-center transition-colors duration-150 ${
                          user.suspended 
                            ? 'bg-gray-50 cursor-not-allowed opacity-60' 
                            : 'hover:bg-rose-50 cursor-pointer'
                        } ${index === 0 ? 'rounded-t-xl' : ''} ${index === searchResults.length - 1 ? 'rounded-b-xl' : ''}`}
                        onClick={() => !user.suspended && startConversationWith(user)}
                      >
                        <div className="relative">
                          <Avatar 
                            user={{
                              name: user.name || user.display_name,
                              displayName: user.name || user.display_name,
                              avatar: user.avatar
                            }}
                            size="md"
                            className="mr-3"
                          />
                          {user.is_online && (
                            <span className="absolute bottom-0 right-2 block h-3 w-3 rounded-full bg-green-500 ring-2 ring-white"></span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {user.name || user.display_name || 'Unknown User'}
                            </p>
                          </div>
                          {user.suspended ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-50 text-red-700 border border-red-100 mt-1">
                              Suspended
                            </span>
                          ) : user.is_online ? (
                            <span className="inline-flex items-center text-xs text-gray-500 mt-1">
                              <span className="w-2 h-2 bg-green-500 rounded-full mr-1"></span>
                              Online
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-xs text-gray-500 mt-1">
                              <span className="w-2 h-2 bg-gray-300 rounded-full mr-1"></span>
                              Offline
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin" style={{ height: showUserSearch ? 'calc(100% - 130px)' : 'calc(100% - 60px)' }}>
            {/* Date separator */}
            <div className="px-4 py-2">
              <div className="text-center">
                <span className="inline-block px-3 py-0.5 bg-gray-100 text-xs text-gray-500 rounded-full">Today</span>
              </div>
            </div>
            <div className="px-4 py-3 border-b border-gray-100 bg-indigo-50">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Recent Chats</h3>
            </div>
            
            {recents.length === 0 && !showUserSearch && (
              <div className="flex flex-col items-center justify-center h-full px-4 py-12 text-center">
                <div className="bg-indigo-50 w-20 h-20 rounded-full flex items-center justify-center mb-4 shadow-inner">
                  <svg className="w-10 h-10 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-700 mb-1">No conversations yet</h3>
                <p className="text-sm text-gray-500 max-w-xs">Start a new conversation by clicking the button above</p>
                <button 
                  onClick={() => setShowUserSearch(true)}
                  className="mt-4 px-4 py-2 bg-rose-50 text-primary-red rounded-full text-sm font-medium hover:bg-rose-100 transition-colors border border-rose-100 hover:border-rose-200"
                >
                  Start Messaging
                </button>
              </div>
            )}
            
            <div className="divide-y divide-gray-100">
              {recents.map((conversation, index) => {
                const messagePreview = conversation.content;
                const isImage = messagePreview && (messagePreview.includes('uploads/') || messagePreview.match(/\.(jpg|jpeg|png|gif|webp)$/i));
                const displayPreview = isImage ? 'Image 📷' : (messagePreview || 'No messages yet');
                const isActive = peer?.id === conversation.id;
                
                return (
                  <div 
                    key={`conv-${conversation.id}`} 
                    className={`p-3 hover:bg-gray-50/60 transition-colors cursor-pointer group relative overflow-hidden ${
                      isActive ? 'bg-rose-50/60 border-r-2 border-primary-red' : 'hover:bg-gray-50/60'
                    }`}
                    onClick={() => openPeerFromRecent(conversation)}
                    style={{
                      animation: `fadeIn ${0.1 * (index + 1)}s ease-out forwards`,
                      opacity: 0,
                      transform: 'translateX(-10px)'
                    }}
                  >
                    {/* Active state indicator */}
                    {isActive && (
                      <div className="absolute left-0 top-0 h-full w-1 bg-primary-red rounded-r"></div>
                    )}
                    
                    <div className="flex items-center">
                      <div className="relative flex-shrink-0">
                        <div className={`relative ${conversation.hasUnread ? 'p-0.5' : ''}`}>
                          <Avatar 
                            user={{
                              name: conversation.name,
                              displayName: conversation.name,
                              avatar: conversation.avatar
                            }}
                            size="lg"
                            className="transition-transform duration-200 group-hover:scale-105"
                          />
                          {conversation.is_online && (
                            <span className="absolute bottom-0 right-0 block w-3 h-3 rounded-full bg-green-500"></span>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex-1 min-w-0 ml-3">
                        <div className="flex justify-between items-baseline">
                          <h4 className="text-sm font-semibold text-gray-900 truncate">
                            {conversation.name}
                          </h4>
                          <span className="text-xs text-gray-400 ml-2 whitespace-nowrap">
                            {formatTimestamp(conversation.created_at)}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between mt-0.5">
                          <p className={`text-sm truncate ${
                            conversation.hasUnread ? 'font-medium text-gray-900' : 'text-gray-500'
                          }`}>
                            {displayPreview.length > 30 
                              ? `${displayPreview.substring(0, 30)}...` 
                              : displayPreview}
                          </p>
                          
                          {conversation.hasUnread && (
                            <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 ml-2"></span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right side - Chat area */}
        <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-50 to-white relative">
          {peer ? (
            <>
              <div className="bg-white p-3 border-b border-gray-100 shadow-sm flex items-center sticky top-0 z-10">
                <div className="relative mr-3">
                  <Avatar 
                    user={{
                      name: peer?.name,
                      displayName: peer?.name,
                      avatar: peer?.avatar
                    }}
                    size="lg"
                    className="shadow-sm"
                  />
                  {peer?.is_online && (
                    <span className="absolute bottom-0 right-0 block w-3 h-3 rounded-full bg-green-500"></span>
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center">
                    <button
                      onClick={() => handleProfileClick(peer?.id)}
                      className="font-semibold text-lg text-gray-900 hover:text-blue-600 transition-colors text-left flex items-center group"
                      title="View profile"
                    >
                      {peer?.name ?? 'User'}
                      <svg 
                        className="w-4 h-4 ml-1.5 text-gray-400 group-hover:text-blue-500 transition-colors" 
                        fill="none" 
                        viewBox="0 0 24 24" 
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </button>
                    {peer?.is_online ? (
                      <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-800 text-xs font-medium rounded-full flex items-center">
                        <span className="w-2 h-2 bg-green-500 rounded-full mr-1"></span>
                        Online
                      </span>
                    ) : (
                      <span className="ml-2 px-2 py-0.5 bg-gray-100 text-gray-500 text-xs font-medium rounded-full">
                        Offline
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {peer?.is_online ? 'Active now' : 'Last seen recently'}
                  </p>
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto bg-gradient-to-b from-white/80 to-gray-50/60 scrollbar-thin">
                {/* Date indicator */}
                <div className="text-center mb-4">
                  <span className="inline-block px-3 py-1 bg-white text-xs text-gray-500 rounded-full shadow-sm border border-gray-100">
                    Today, {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                {thread.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full transform transition-all duration-300 animate-fade-in">
                    <div className="text-7xl mb-6 text-blue-400 opacity-80">💬</div>
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">Start your conversation with {peer?.name ?? 'User'}</h3>
                    <p className="text-gray-500">Send a message below to begin</p>
                    <div className="mt-4 w-16 h-1 bg-blue-200 rounded-full"></div>
                  </div>
                ) : (
                  <div className="min-h-full space-y-3 py-2">
                    {thread.map((m) => (
                      <div 
                        key={m.id} 
                        className={`flex ${isMine(m) ? 'justify-end' : 'justify-start'} transition-all duration-200 transform hover:scale-[1.01]`}
                        style={{ animation: 'fadeIn 0.3s ease-out' }}
                      >
                        <div 
                          className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl transition-all duration-200 ${
                            isMine(m) 
                              ? 'bg-gradient-to-r from-primary-red to-rose-600 text-white rounded-br-sm shadow-md' 
                              : 'bg-white text-gray-800 rounded-bl-sm border border-gray-200/60 shadow-sm'
                          }`}
                        >
                          <p className="text-sm leading-relaxed">{m.content}</p>
                          <div className="flex justify-end mt-1">
                            <span className={`text-xs flex items-center ${
                              isMine(m) 
                                ? 'text-indigo-100' 
                                : 'text-gray-400'
                            }`}>
                              {new Date(Number(m.created_at) * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              {isMine(m) && (
                                <span className="ml-1 flex items-center">
                                  {m.is_read ? (
                                    <>
                                      <span className="text-blue-200">✓</span>
                                      <span className="-ml-1 text-blue-200">✓</span>
                                    </>
                                  ) : (
                                    <span className="text-gray-300">✓</span>
                                  )}
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                    {/* Invisible element to ensure scroll target is at bottom */}
                    <div ref={messagesEndRef} className="h-4" />
                  </div>
                )}
              </div>

              <div className="bg-white p-3 border-t border-gray-100 shadow-inner sticky bottom-0">
                <div className="flex items-center space-x-3">
                  <div className="flex-1 relative transition-all duration-200">
                    <div className="relative w-full">
                      <input
                        id="message-input"
                        name="message"
                        value={msg}
                        onChange={e => setMsg(e.target.value)}
                        onKeyPress={e => e.key === 'Enter' && send()}
                        placeholder={`Message ${peer?.name ?? 'User'}...`}
                        className="w-full pl-5 pr-16 py-3 border-0 rounded-full focus:outline-none focus:ring-2 focus:ring-primary-red/40 bg-gray-100/60 text-gray-800 placeholder-gray-400 transition-all duration-200 shadow-sm"
                        autoComplete="off"
                        style={{
                          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                        }}
                      />
                      <div className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-gray-50 rounded-r-full pr-2 emoji-picker-container">
                        <div className="relative">
                          <button 
                            type="button" 
                            className="p-1.5 rounded-full text-gray-500 hover:text-blue-500 hover:bg-blue-50 transition-colors"
                            aria-label="Add emoji"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowEmojiPicker(!showEmojiPicker);
                            }}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </button>
                          {showEmojiPicker && (
                            <div className="absolute bottom-full right-0 mb-2 z-50">
                              <EmojiPicker 
                                onEmojiClick={handleEmojiClick}
                                autoFocusSearch={false}
                                skinTonesDisabled
                                previewConfig={{
                                  showPreview: false
                                }}
                                width={300}
                                height={350}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <button
                    id="send-message-button"
                    onClick={send}
                    disabled={!msg.trim()}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 ml-2 ${
                      msg.trim() 
                        ? 'bg-gradient-to-r from-primary-red to-rose-600 text-white shadow-md hover:shadow-lg' 
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                    style={{
                      boxShadow: msg.trim() ? '0 2px 5px -1px rgba(239, 68, 68, 0.3), 0 1px 3px -1px rgba(239, 68, 68, 0.2)' : 'none',
                      transition: 'all 0.2s ease-in-out',
                      flexShrink: 0
                    }}
                    aria-label="Send message"
                    type="button"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" style={{
                      transform: 'rotate(-30deg)',
                      marginLeft: '1px',
                      marginTop: '1px'
                    }}>
                      <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z"/>
                    </svg>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500 bg-gradient-to-br from-white/80 to-gray-50/60 p-6">
              <div className="relative mb-8">
                <div className="absolute inset-0 bg-primary-red/10 rounded-full animate-pulse"></div>
                <div className="relative w-32 h-32 bg-gradient-to-br from-primary-red to-rose-600 rounded-full flex items-center justify-center shadow-inner">
                  <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                </div>
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-2">Welcome to MIU Hub Messages</h3>
              <p className="text-gray-600 text-center max-w-md mb-8">
                Connect with your peers, share ideas, and collaborate in real-time. Select a conversation or start a new one to begin.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={() => setShowUserSearch(true)}
                  className="px-6 py-3 bg-gradient-to-r from-primary-red to-rose-600 hover:from-primary-red/90 hover:to-rose-600/90 text-white font-medium rounded-full shadow-md hover:shadow-lg transform transition-all hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-primary-red/40 focus:ring-opacity-50 flex items-center justify-center"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Start New Chat
                </button>
                <button className="px-6 py-3 bg-white border border-gray-200 text-gray-700 font-medium rounded-full shadow-sm hover:bg-gray-50 transition-colors flex items-center justify-center">
                  <svg className="w-5 h-5 mr-2 text-primary-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Quick Start Guide
                </button>
              </div>
              
              <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                {[
                  { icon: '🔒', title: 'End-to-End', desc: 'Secure' },
                  { icon: '⚡', title: 'Fast', desc: 'Realtime' },
                  { icon: '🌐', title: 'Cross-Platform', desc: 'Access' },
                  { icon: '💬', title: 'Unlimited', desc: 'Messages' }
                ].map((item, i) => (
                  <div key={i} className="p-4 bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                    <div className="text-2xl mb-2">{item.icon}</div>
                    <div className="font-semibold text-gray-800">{item.title}</div>
                    <div className="text-sm text-gray-500">{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
