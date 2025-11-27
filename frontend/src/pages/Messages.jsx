import React, { useEffect, useState, useRef } from 'react';
import client from '../api/api.js';
import socket from '../realtime/socket.js';

export default function Messages() {
  const [recents, setRecents] = useState([]);
  const [peer, setPeer] = useState(null);
  const [thread, setThread] = useState([]);
  const [msg, setMsg] = useState('');
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      console.log('🔄 Scrolling to bottom...');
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
      console.log('❌ messagesEndRef not available for scrolling');
    }
  };

  useEffect(() => {
    if (peer && thread.length > 0) {
      // Scroll to bottom when opening a conversation
      console.log('🔄 Opening conversation, scrolling to bottom...');
      setTimeout(() => scrollToBottom(), 100);
    }
  }, [peer, thread]);

  const me = JSON.parse(localStorage.getItem('miu_user') || 'null');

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
      const meId = me?.id;
      const otherId = msg.from_user === meId ? msg.to_user : msg.from_user;

      // Update recents: move or update preview
      setRecents(prev => {
        const existing = prev.find(p => p.id === otherId);
        const updated = prev.filter(p => p.id !== otherId);
        const conv = existing ? { ...existing, content: msg.content, created_at: msg.created_at } : { id: otherId, name: msg.from_name || msg.to_name || 'User', content: msg.content, created_at: msg.created_at };
        // mark as unread if incoming
        if (msg.to_user === meId) conv.hasUnread = true;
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
      console.log('Loading conversations...');
      const res = await client.get('/messages');
      const data = res.data;

      // Handle authentication error
      if (data && typeof data === 'object' && data.error === 'Authentication required') {
        console.log('Authentication required - redirecting to login');
        alert('Please login to access messages');
        window.location.href = '/login';
        return;
      }

      if (!data || !Array.isArray(data)) {
        console.log('No conversation data received or not an array:', typeof data, data);
        setRecents([]);
        return;
      }
      // Enhanced conversation grouping with unread status
      const conversations = {};
      data.forEach(msg => {
        const otherId = msg.from_user === me.id ? msg.to_user : msg.from_user;
        const otherName = msg.from_user === me.id ? msg.to_name : msg.from_name;

        if (otherId && otherId !== me.id && otherName) {
          // If we haven't seen this conversation or this message is newer, update it
          if (!conversations[otherId] || msg.created_at > conversations[otherId].created_at) {
            conversations[otherId] = {
              id: otherId,
              name: otherName,
              content: msg.content,
              created_at: msg.created_at,
              is_read: msg.is_read,
              from_user: msg.from_user,
              to_user: msg.to_user
            };
          }
          // Track unread status
          if (msg.to_user === me.id && msg.is_read === 0) {
            conversations[otherId].hasUnread = true;
          }
        }
      });

      const result = Object.values(conversations);
      console.log('Processed conversations:', result);
      setRecents(result);
    } catch (error) {
      console.error('Failed to load conversations:', error);
      if (error.response?.status === 401) {
        console.log('Authentication failed - redirecting to login');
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
      console.log('Searching for:', searchQuery);
      const res = await client.get(`/search/users?q=${encodeURIComponent(searchQuery)}`);
      console.log('Search response:', res.data);

      const data = res.data;

      // Handle authentication error
      if (data && typeof data === 'object' && data.error === 'Authentication required') {
        console.log('Authentication required - redirecting to login');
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
        console.log('Authentication failed - redirecting to login');
        alert('Please login to search users');
        window.location.href = '/login';
      } else {
        setSearchResults([]);
      }
    }
  }

  useEffect(() => {
    if (showUserSearch) {
      searchUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  function startConversationWith(user) {
    // Defensive checks: make sure user object has id and a usable name
    if (!user || (!user.id && !user.uid)) {
      console.warn('startConversationWith: invalid user object', user);
      return;
    }
    const userId = user.id ?? user.uid;
    const userName = user.display_name ?? user.name ?? user.email ?? 'User';

    setPeer({ id: userId, name: userName });
    setShowUserSearch(false);
    setSearchQuery('');
    setSearchResults([]);

    // Immediately load the thread to ensure chat opens reliably
    // (this complements the useEffect that listens to peer)
    loadThread(userId).then(() => {
      setTimeout(() => scrollToBottom(), 150);
    }).catch(err => {
      console.warn('Failed to load thread on startConversationWith:', err);
    });
  }

  function openPeerFromRecent(conversation) {
    if (!conversation || !conversation.id) {
      console.warn('openPeerFromRecent: invalid conversation', conversation);
      return;
    }
    setPeer({ id: conversation.id, name: conversation.name ?? 'User' });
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
        console.log('Authentication required - redirecting to login');
        alert('Please login to view messages');
        window.location.href = '/login';
        return;
      }

      // Sort messages by timestamp (oldest first for WhatsApp-style chat)
      const sortedData = Array.isArray(data)
        ? data.sort((a, b) => Number(a.created_at) - Number(b.created_at))
        : [];
      console.log('Raw message data:', (data || []).map(m => ({ id: m.id, content: m.content, timestamp: m.created_at })));
      console.log('Sorted messages (oldest first):', sortedData.map(m => ({ id: m.id, content: m.content, timestamp: m.created_at })));
      setThread(sortedData);

      // attempt to scroll to bottom after thread set
      setTimeout(() => scrollToBottom(), 150);
    } catch (error) {
      console.error('Failed to load thread:', error);
      if (error.response?.status === 401) {
        console.log('Authentication failed - redirecting to login');
        alert('Please login to view messages');
        window.location.href = '/login';
      } else {
        setThread([]);
      }
    }
  }

  async function send() {
    if (!peer || !msg.trim()) return;

    const content = msg.trim();
    setMsg('');

    // Optimistic append: create temp message to show immediately
    const tempId = `temp-${Date.now()}`;
    const tempMsg = { id: tempId, from_user: me.id, to_user: peer.id, content, is_read: 0, created_at: Math.floor(Date.now()/1000), from_name: me.display_name };
    setThread(prev => [...prev, tempMsg]);
    setTimeout(() => scrollToBottom(), 50);

    try {
      const res = await client.post('/messages', { to_user: peer.id, content });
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
    <div className="max-w-6xl mx-auto bg-white rounded-lg shadow-lg overflow-hidden animate-fade-in">
      <div className="flex h-[600px]">
        <div className="w-1/3 bg-gray-50 border-r">
          <div className="p-4 border-b">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-lg font-semibold">Messages</h3>
              <button
                onClick={() => setShowUserSearch(!showUserSearch)}
                className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm"
              >
                + New Chat
              </button>
            </div>
            {showUserSearch && (
              <div className="mb-3">
                <input
                  id="user-search-input"
                  name="userSearch"
                  type="text"
                  placeholder="Search users..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-blue-500 text-sm"
                  autoComplete="off"
                />
                {searchResults.length > 0 && (
                  <div className="mt-2 max-h-32 overflow-y-auto border rounded bg-white">
                    {searchResults.map(user => (
                      <div
                        key={user.id ?? user.uid ?? user.email}
                        onClick={() => startConversationWith(user)}
                        className="p-2 hover:bg-gray-100 cursor-pointer border-b last:border-b-0 flex items-center"
                      >
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm mr-2">
                          {(user.display_name?.charAt(0).toUpperCase() || user.name?.charAt(0)?.toUpperCase() || '?')}
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-sm">{user.display_name ?? user.name ?? user.email}</div>
                          <div className="text-xs text-gray-500">{user.email}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="overflow-y-auto" style={{height: showUserSearch ? 'calc(100% - 180px)' : 'calc(100% - 80px)'}}>
            {/* Pinned Chats Section */}
            <div className="border-b bg-gray-50">
              <div className="px-3 py-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Pinned Chats</h3>
                  <button className="text-xs text-gray-500 hover:text-gray-700">
                    📌
                  </button>
                </div>
              </div>
              <div className="px-3 pb-2">
                <div className="text-center text-gray-400 text-xs py-4">
                  <div className="text-2xl mb-1">📌</div>
                  <p>No pinned chats yet</p>
                  <p className="text-xs mt-1">Long press on a chat to pin it</p>
                </div>
              </div>
            </div>
            
            {/* Regular Chats */}
            <div>
              <div className="px-3 py-2">
                <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Recent Chats</h3>
              </div>
            </div>
            {recents.length === 0 && !showUserSearch && (
              <div className="p-4 text-center text-gray-500">
                <div className="text-4xl mb-2">💬</div>
                <div className="text-sm">No conversations yet</div>
                <div className="text-xs mt-1">Click "New Chat" to start messaging!</div>
              </div>
            )}
            {recents.map(conversation => {
              const messagePreview = conversation.content;
              const isImage = messagePreview && (messagePreview.includes('uploads/') || messagePreview.match(/\.(jpg|jpeg|png|gif|webp)$/i));
              const displayPreview = isImage ? 'Image 📷' : messagePreview;
              
              return (
              <div key={`conv-${conversation.id}`} className={`p-3 border-b hover:bg-gray-100 transition-colors ${peer?.id === conversation.id ? 'bg-blue-50 border-l-4 border-l-blue-500':''}`}>
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white font-semibold mr-3 flex-shrink-0 cursor-pointer hover:bg-green-600 transition-colors relative">
                    {conversation.name?.charAt(0).toUpperCase() || '?'}
                    {conversation.hasUnread && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full border-2 border-white"></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 cursor-pointer" onClick={() => openPeerFromRecent(conversation)}>
                    <div className="flex justify-between items-start">
                      <div className="font-semibold text-gray-900 truncate">{conversation.name}</div>
                      <div className="text-xs text-gray-500 ml-2 flex-shrink-0">{formatTimestamp(conversation.created_at)}</div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600 truncate">{displayPreview}</div>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      Offline
                    </div>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          {peer ? (
            <>
              <div className="bg-gray-100 p-4 border-b flex items-center">
                <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white font-semibold mr-3">
                  {(peer?.name && peer.name.charAt) ? peer.name.charAt(0).toUpperCase() : '?'}
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-lg">{peer?.name ?? 'User'}</h4>
                  <p className="text-sm text-gray-600">Active now</p>
                </div>
                <div className="flex items-center space-x-2">
                  <button className="p-2 hover:bg-gray-200 rounded-full transition-colors" title="Message info">
                    ℹ️
                  </button>
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-gray-50">
                {thread.length === 0 ? (
                  <div className="text-center text-gray-500 mt-20">
                    <div className="text-6xl mb-4">💬</div>
                    <p>Start your conversation with {peer?.name ?? 'User'}</p>
                    <p className="text-sm">Send a message below</p>
                  </div>
                ) : (
                  <div className="min-h-full">
                    {thread.map((m, index) => {
                      console.log(`📱 Display position ${index}:`, { id: m.id, content: m.content, timestamp: m.created_at });
                      return (
                      <div key={m.id} className={`flex ${m.from_user === me?.id ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg shadow-sm ${m.from_user === me?.id ? 'bg-blue-500 text-white rounded-br-none' : 'bg-white text-gray-800 rounded-bl-none border'}`}>
                          <p className="text-sm">{m.content}</p>
                          <p className={`text-xs mt-1 ${m.from_user === me?.id ? 'text-blue-100' : 'text-gray-500'}`}>
                            {new Date(Number(m.created_at) * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </p>
                        </div>
                      </div>
                      );
                    })}
                    {/* Invisible element to ensure scroll target is at bottom */}
                    <div ref={messagesEndRef} className="h-4" />
                  </div>
                )}
              </div>

              <div className="bg-white p-4 border-t">
                <div className="flex items-center space-x-2">
                  <div className="flex-1 relative">
                    <input
                      id="message-input"
                      name="message"
                      value={msg}
                      onChange={e => setMsg(e.target.value)}
                      onKeyPress={e => e.key === 'Enter' && send()}
                      placeholder={`Message ${peer?.name ?? 'User'}...`}
                      className="w-full px-4 py-3 border rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
                      autoComplete="off"
                    />
                  </div>
                  <button
                    id="send-message-button"
                    onClick={send}
                    disabled={!msg.trim()}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${msg.trim() ? 'bg-blue-500 hover:bg-blue-600 text-white' : 'bg-gray-300 text-gray-500 cursor-not-allowed'}`}
                    aria-label="Send message"
                    type="button"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z"/>
                    </svg>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500 bg-gray-50">
              <div className="text-8xl mb-4">💬</div>
              <h3 className="text-xl font-semibold mb-2">MIU Hub Messages</h3>
              <p className="text-center max-w-md">
                Select a conversation from the left sidebar to start chatting, or click "New Chat" to find someone to message.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
