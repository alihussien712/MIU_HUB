import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiUsers,
  FiShield,
  FiAlertTriangle,
  FiFileText,
  FiRefreshCw,
  FiTrash2,
  FiEye,
  FiEyeOff,
  FiLock,
  FiUnlock,
  FiCheckCircle,
  FiXCircle,
  FiBarChart2,
  FiLogOut,
  FiMessageSquare,
  FiCalendar,
  FiEdit2,
  FiX,
  FiInfo,
  FiZoomIn,
  FiZoomOut,
  FiMaximize2,
  FiMinimize2,
  FiChevronLeft,
  FiChevronRight,
  FiExternalLink,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../api/api';
import { connect, disconnect, on, off } from '../realtime/socket';

const FILES_URL = import.meta.env.VITE_FILES_URL || "http://localhost:8000";

const TABS = [
  { id: 'users', label: 'Manage Users', icon: FiUsers },
  { id: 'content', label: 'Moderate Content', icon: FiShield },
  { id: 'reports', label: 'View Reports', icon: FiAlertTriangle },
  { id: 'events', label: 'Share Events', icon: FiCalendar },
  { id: 'action-logs', label: 'Action Logs', icon: FiFileText },
];

const CONTENT_TABS = [
  { id: 'posts', label: 'Posts', icon: FiFileText },
  { id: 'comments', label: 'Comments', icon: FiMessageSquare },
];

const ROLE_OPTIONS = [
  { label: 'User', value: 'user' },
  { label: 'Moderator', value: 'moderator' },
  { label: 'Super Admin', value: 'superadmin' },
];

const ROLE_HIERARCHY = {
  user: 1,
  moderator: 2,
  superadmin: 3
};

const ROLE_COLORS = {
  user: 'bg-blue-100 text-blue-700',
  moderator: 'bg-purple-100 text-purple-700',
  superadmin: 'bg-red-100 text-red-700'
};

const POST_STATUS_FILTERS = [
  { label: 'All', value: 'all' },
];

const COMMENT_STATUS_FILTERS = [
  { label: 'All', value: 'all' },
];

const defaultModerationReasons = {
  hide: 'Post hidden via admin dashboard.',
  show: 'Post restored via admin dashboard.',
  delete: 'Post removed via admin dashboard.',
  delete_comment: 'Comment removed via admin dashboard.',
};

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-white/10 p-6 text-white shadow-xl">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm uppercase tracking-wide text-white/60">{label}</p>
        <Icon className="text-white/70" size={18} />
      </div>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}

export default function AdminDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState('users');
  const [contentTab, setContentTab] = useState('posts'); // Sub-tabs for content moderation
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [reports, setReports] = useState([]);
  const [actionLogs, setActionLogs] = useState([]);
  const [events, setEvents] = useState([]);
  const [postStatusFilter, setPostStatusFilter] = useState('all');
  const [commentStatusFilter, setCommentStatusFilter] = useState('all');
  const [eventStatusFilter, setEventStatusFilter] = useState('all');
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventFormData, setEventFormData] = useState({
    title: '',
    description: '',
    event_date: '',
    location: '',
    icon: '📌'
  });
  const [loading, setLoading] = useState({
    stats: false,
    users: false,
    posts: false,
    comments: false,
    reports: false,
    actionLogs: false,
    events: false,
  });
  const [reportActions, setReportActions] = useState({}); // Track individual report actions
  const [selectedPost, setSelectedPost] = useState(null); // For post details modal
  const [showPostModal, setShowPostModal] = useState(false); // Post details modal visibility
  const [imageViewer, setImageViewer] = useState({ 
    open: false, 
    images: [], 
    currentIndex: 0,
    zoom: 1,
    position: { x: 0, y: 0 }
  }); // Enhanced image viewer state

  const setLoadingState = useCallback((key, value) => {
    setLoading((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Enhanced image viewer handlers
  const openImageViewer = useCallback((images, startIndex = 0) => {
    setImageViewer({
      open: true,
      images: images.map(img => `${FILES_URL}${img}`),
      currentIndex: startIndex,
      zoom: 1,
      position: { x: 0, y: 0 }
    });
  }, []);

  const closeImageViewer = useCallback(() => {
    setImageViewer(prev => ({ ...prev, open: false }));
  }, []);

  const navigateImage = useCallback((direction) => {
    setImageViewer(prev => {
      const newIndex = direction === 'next' 
        ? (prev.currentIndex + 1) % prev.images.length
        : (prev.currentIndex - 1 + prev.images.length) % prev.images.length;
      return { ...prev, currentIndex: newIndex, zoom: 1, position: { x: 0, y: 0 } };
    });
  }, []);

  const handleZoom = useCallback((delta) => {
    setImageViewer(prev => {
      const newZoom = Math.max(0.5, Math.min(3, prev.zoom + delta));
      return { ...prev, zoom: newZoom, position: { x: 0, y: 0 } };
    });
  }, []);

  const resetZoom = useCallback(() => {
    setImageViewer(prev => ({ ...prev, zoom: 1, position: { x: 0, y: 0 } }));
  }, []);

  // Keyboard navigation for image viewer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!imageViewer.open) return;
      
      switch(e.key) {
        case 'Escape':
          closeImageViewer();
          break;
        case 'ArrowLeft':
          navigateImage('prev');
          break;
        case 'ArrowRight':
          navigateImage('next');
          break;
        case '+':
        case '=':
          handleZoom(0.25);
          break;
        case '-':
          handleZoom(-0.25);
          break;
        case '0':
          resetZoom();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [imageViewer.open, closeImageViewer, navigateImage, handleZoom, resetZoom]);

  const loadStats = useCallback(async () => {
    try {
      setLoadingState('stats', true);
      const res = await api.get('/admin/stats');
      setStats(res.data);
    } catch (error) {
      console.error('Failed to load stats', error);
      toast.error('Unable to load admin statistics.');
    } finally {
      setLoadingState('stats', false);
    }
  }, [setLoadingState]);

  const loadUsers = useCallback(async () => {
    try {
      setLoadingState('users', true);
      const res = await api.get('/admin/users');
      setUsers(res.data || []);
    } catch (error) {
      console.error('Failed to load users', error);
      toast.error('Unable to load users.');
    } finally {
      setLoadingState('users', false);
    }
  }, [setLoadingState]);

  const loadPosts = useCallback(
    async (statusValue = postStatusFilter) => {
      try {
        setLoadingState('posts', true);
        const params = new URLSearchParams();
        params.append('status', statusValue);
        const res = await api.get(`/admin/posts?${params.toString()}`);
        setPosts(res.data || []);
      } catch (error) {
        console.error('Failed to load posts', error);
        toast.error('Unable to load posts.');
      } finally {
        setLoadingState('posts', false);
      }
    },
    [postStatusFilter, setLoadingState]
  );

  const loadComments = useCallback(
    async (statusValue = commentStatusFilter) => {
      try {
        setLoadingState('comments', true);
        const params = new URLSearchParams();
        params.append('status', statusValue);
        const res = await api.get(`/admin/comments?${params.toString()}`);
        console.log('Comments API Response:', res.data); // Debug log
        setComments(res.data.comments || []); // Extract comments array from response
      } catch (error) {
        console.error('Failed to load comments', error);
        toast.error('Unable to load comments.');
        setComments([]); // Ensure comments is always an array
      } finally {
        setLoadingState('comments', false);
      }
    },
    [commentStatusFilter, setLoadingState]
  );

  const loadReports = useCallback(async () => {
    try {
      setLoadingState('reports', true);
      const res = await api.get('/reports');
      setReports(res.data || []);
    } catch (error) {
      console.error('Failed to load reports', error);
      toast.error('Unable to load reports.');
    } finally {
      setLoadingState('reports', false);
    }
  }, [setLoadingState]);

  const loadPostDetails = useCallback(async (postId) => {
    try {
      const res = await api.get(`/reports/${postId}/post-details`);
      if (res.data.success) {
        setSelectedPost(res.data.post);
        setShowPostModal(true);
      } else {
        toast.error(res.data.error || 'Failed to load post details');
      }
    } catch (error) {
      console.error('Failed to load post details', error);
      toast.error('Unable to load post details.');
    }
  }, []);

  const loadActionLogs = useCallback(async () => {
    try {
      setLoadingState('actionLogs', true);
      const res = await api.get('/admin/action-logs');
      setActionLogs(res.data || []);
    } catch (error) {
      console.error('Failed to load action logs', error);
      toast.error('Unable to load action logs.');
    } finally {
      setLoadingState('actionLogs', false);
    }
  }, [setLoadingState]);

  const loadEvents = useCallback(async (statusValue = eventStatusFilter) => {
    try {
      setLoadingState('events', true);
      const params = new URLSearchParams();
      params.append('status', statusValue);
      const res = await api.get(`/admin/events/list?${params.toString()}`);
      setEvents(res.data?.events || []);
    } catch (error) {
      console.error('Failed to load events', error);
      toast.error('Unable to load events.');
    } finally {
      setLoadingState('events', false);
    }
  }, [eventStatusFilter, setLoadingState]);

  const handleCreateEvent = useCallback(async (e) => {
    e.preventDefault();
    
    if (!eventFormData.title.trim() || !eventFormData.event_date) {
      toast.error('Title and event date are required');
      return;
    }

    try {
      const eventDate = Math.floor(new Date(eventFormData.event_date).getTime() / 1000);
      const payload = {
        title: eventFormData.title,
        description: eventFormData.description,
        event_date: eventDate,
        location: eventFormData.location,
        icon: eventFormData.icon
      };

      if (editingEvent) {
        await api.put(`/admin/events/${editingEvent.id}`, payload);
        toast.success('Event updated successfully');
      } else {
        await api.post('/admin/events/create', payload);
        toast.success('Event created and shared successfully');
      }

      setShowEventForm(false);
      setEditingEvent(null);
      setEventFormData({
        title: '',
        description: '',
        event_date: '',
        location: '',
        icon: '📌'
      });
      loadEvents(eventStatusFilter);
    } catch (error) {
      console.error('Failed to save event', error);
      toast.error(error.response?.data?.error || 'Failed to save event');
    }
  }, [eventFormData, editingEvent, eventStatusFilter, loadEvents]);

  const handleDeleteEvent = useCallback(async (eventId) => {
    if (!window.confirm('Delete this event?')) return;

    try {
      await api.delete(`/admin/events/${eventId}`);
      toast.success('Event deleted successfully');
      loadEvents(eventStatusFilter);
    } catch (error) {
      console.error('Failed to delete event', error);
      toast.error(error.response?.data?.error || 'Failed to delete event');
    }
  }, [eventStatusFilter, loadEvents]);

  const handleEditEvent = useCallback((event) => {
    const eventDate = new Date(event.event_date * 1000).toISOString().slice(0, 16);
    setEventFormData({
      title: event.title,
      description: event.description || '',
      event_date: eventDate,
      location: event.location || '',
      icon: event.icon || '📌'
    });
    setEditingEvent(event);
    setShowEventForm(true);
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (activeTab === 'users') {
      loadUsers();
    } else if (activeTab === 'content') {
      if (contentTab === 'posts') {
        loadPosts(postStatusFilter);
      } else if (contentTab === 'comments') {
        loadComments(commentStatusFilter);
      }
    } else if (activeTab === 'reports') {
      loadReports();
    } else if (activeTab === 'events') {
      loadEvents(eventStatusFilter);
    } else if (activeTab === 'action-logs') {
      loadActionLogs();
    }
  }, [activeTab, contentTab, loadUsers, loadPosts, loadComments, loadReports, loadEvents, loadActionLogs, postStatusFilter, commentStatusFilter, eventStatusFilter]);

  // Real-time admin updates
  useEffect(() => {
    const handleAdminAction = (data) => {
      console.log('Admin action received:', data);
      
      // Refresh users list if user management action
      if (['suspend', 'reinstate', 'role_change', 'delete'].includes(data.action)) {
        if (activeTab === 'users') {
          loadUsers();
        }
        if (activeTab === 'action-logs') {
          loadActionLogs();
        }
        
        // Show toast notification
        const actionMessages = {
          suspend: `User suspended: ${data.data?.user_name || 'Unknown'}`,
          reinstate: `User reinstated: ${data.data?.user_name || 'Unknown'}`,
          role_change: `Role changed for ${data.data?.user_name || 'Unknown'}: ${data.data?.old_role} → ${data.data?.new_role}`,
          delete: `User deleted: ${data.data?.user_name || 'Unknown'}`
        };
        
        toast(actionMessages[data.action] || `Admin action: ${data.action}`);
      }
    };

    // Connect to socket and listen for admin actions
    connect();
    on('admin:action', handleAdminAction);
    
    return () => {
      off('admin:action', handleAdminAction);
    };
  }, [activeTab, loadUsers, loadActionLogs]);

  const handleRoleChange = async (userId, currentRole, nextRole) => {
    if (currentRole === nextRole) return;
    
    const confirmMessage = `Change role from ${currentRole} to ${nextRole}?\n\nThis action will be logged.`;
    if (!window.confirm(confirmMessage)) {
      return;
    }

    try {
      const response = await api.put(`/admin/users/${userId}/role`, { role: nextRole });
      toast.success(response.data?.message || 'Role updated successfully');
      loadUsers();
    } catch (error) {
      console.error('Role update failed', error);
      const errorMsg = error.response?.data?.error || 'Unable to update role.';
      toast.error(errorMsg);
    }
  };

  const handleSuspend = async (userId, userName) => {
    const reason = window.prompt(
      `Enter suspension reason for ${userName}:\n\n(Max 255 characters)`,
      ''
    );

    if (reason === null) return;

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      toast.error('Suspension reason is required');
      return;
    }

    if (trimmedReason.length > 255) {
      toast.error('Reason must be 255 characters or less');
      return;
    }

    if (!window.confirm(`Suspend ${userName}?\n\nReason: ${trimmedReason}`)) {
      return;
    }

    try {
      await api.post(`/admin/users/${userId}/suspend`, {
        reason: trimmedReason,
      });
      toast.success('User suspended successfully');
      loadUsers();
    } catch (error) {
      console.error('Suspend user failed', error);
      toast.error(error.response?.data?.error || 'Unable to suspend user.');
    }
  };

  const handleReinstate = async (userId, userName) => {
    if (!window.confirm(`Reinstate ${userName}?\n\nThis will restore their account and posts.`)) {
      return;
    }

    try {
      await api.post(`/admin/users/${userId}/reinstate`, {});
      toast.success('User reinstated successfully');
      loadUsers();
    } catch (error) {
      console.error('Reinstate user failed', error);
      toast.error(error.response?.data?.error || 'Unable to reinstate user.');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Delete this user and all associated data? This action cannot be undone.')) {
      return;
    }
    try {
      const response = await api.delete(`/admin/users/${userId}`);
      toast.success(response.data?.message || 'User deleted successfully');
      loadUsers();
    } catch (error) {
      console.error('Delete user failed', error);
      const errorMsg = error.response?.data?.error || 'Unable to delete user.';
      toast.error(errorMsg);
    }
  };

  const handleModeratePost = async (postId, action) => {
    try {
      await api.put(`/admin/posts/${postId}/moderate`, {
        action,
        reason: defaultModerationReasons[action] || 'Updated via admin dashboard.',
      });
      toast.success(`Post ${action === 'show' ? 'restored' : action + 'd'}`);
      loadPosts(postStatusFilter);
    } catch (error) {
      console.error('Moderation failed', error);
      toast.error('Unable to process moderation action.');
    }
  };

  const handleModerateComment = async (commentId, action) => {
    try {
      await api.put(`/admin/comments/${commentId}/moderate`, {
        action,
        reason: defaultModerationReasons[action] || 'Updated via admin dashboard.',
      });
      toast.success(`Comment ${action === 'show' ? 'restored' : action + 'd'}`);
      loadComments(commentStatusFilter);
    } catch (error) {
      console.error('Comment moderation failed', error);
      toast.error('Unable to process comment moderation action.');
    }
  };

  const handleReportAction = async (reportId, status, action) => {
    // Set loading state for this specific report
    setReportActions(prev => ({ 
      ...prev, 
      [reportId]: { ...prev[reportId], [action]: true } 
    }));
    
    try {
      await api.put(`/reports/${reportId}`, { status, action });
      
      // Update the report in local state immediately for better UX
      setReports(prev => prev.map(report => 
        report.id === reportId 
          ? { ...report, status, reviewed_at: Date.now() / 1000 }
          : report
      ));
      
      // Show success message with better context
      const actionMessages = {
        reject: 'Report dismissed successfully',
        delete_post: 'Post removed and report approved'
      };
      toast.success(actionMessages[action] || 'Report updated');
      
      // Remove the loading state after a short delay for visual feedback
      setTimeout(() => {
        setReportActions(prev => ({ 
          ...prev, 
          [reportId]: { ...prev[reportId], [action]: false } 
        }));
      }, 500);
      
    } catch (error) {
      console.error('Report action failed', error);
      toast.error('Unable to update report.');
      
      // Remove loading state on error
      setReportActions(prev => ({ 
        ...prev, 
        [reportId]: { ...prev[reportId], [action]: false } 
      }));
    }
  };

  const statsCards = useMemo(() => {
    if (!stats) {
      return [];
    }
    return [
      { icon: FiUsers, label: 'Total Users', value: stats.total_users ?? '--' },
      { icon: FiBarChart2, label: 'Total Posts', value: stats.total_posts ?? '--' },
      { icon: FiAlertTriangle, label: 'Pending Reports', value: stats.pending_reports ?? '--' },
    ];
  }, [stats]);

  const renderUsers = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-gray-500">
          Use these controls to review user roles, suspend accounts, or remove users entirely.
        </p>
        <button
          type="button"
          onClick={loadUsers}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-sm hover:bg-slate-800 transition"
        >
          <FiRefreshCw className="text-white/70" />
          Refresh
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-100 shadow-sm">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">User</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Activity</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Role</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(users || []).map((record) => (
              <tr key={record.id}>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900">{record.display_name}</span>
                    <span className="text-xs text-slate-500">{record.email}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  <div className="text-xs text-slate-500">
                    {/* Hide activity statistics for superadmins */}
                    {record.role !== 'superadmin' ? (
                      <>
                        <p>Posts: {record.posts_count ?? 0}</p>
                        <p>Comments: {record.comments_count ?? 0}</p>
                        <p>Reports: {record.reports_received ?? 0}</p>
                      </>
                    ) : (
                      <p className="text-slate-400">—</p>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${ROLE_COLORS[record.role] || 'bg-gray-100 text-gray-700'}`}>
                      {record.role === 'superadmin' && <FiShield size={12} />}
                      {record.role === 'moderator' && <FiEye size={12} />}
                      {record.role === 'user' && <FiUsers size={12} />}
                      {ROLE_OPTIONS.find(opt => opt.value === record.role)?.label || record.role}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-2">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold w-fit ${
                        record.account_status === 'suspended'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {record.account_status === 'suspended' ? (
                        <>
                          <FiLock size={12} />
                          Suspended
                        </>
                      ) : (
                        <>
                          <FiCheckCircle size={12} />
                          Active
                        </>
                      )}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {/* Hide all action buttons for superadmins */}
                    {record.role !== 'superadmin' && (
                      <>
                        {/* Role change dropdown - only for superadmins */}
                        {user?.role === 'superadmin' && (
                          <select
                            id={`user-role-${record.id}`}
                            name="userRole"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                            value={record.role || 'user'}
                            onChange={(e) => handleRoleChange(record.id, record.role, e.target.value)}
                          >
                            {ROLE_OPTIONS.filter(opt => opt.value !== 'superadmin').map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                        
                        {/* Suspend/Reinstate buttons */}
                        {record.account_status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleSuspend(record.id, record.display_name)}
                            className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition"
                          >
                            <FiLock size={14} /> Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReinstate(record.id, record.display_name)}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                          >
                            <FiUnlock size={14} /> Reinstate
                          </button>
                        )}
                        
                        {/* Delete button */}
                        <button
                          type="button"
                          onClick={() => handleDelete(record.id, record.display_name)}
                          className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 transition"
                        >
                          <FiTrash2 size={14} /> Delete
                        </button>
                      </>
                    )}
                    
                    {/* No actions for superadmins - already shown in activity column */}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {loading.users && <p className="text-center text-sm text-slate-500 py-4">Loading users…</p>}
      {!loading.users && users.length === 0 && (
        <p className="text-center text-sm text-slate-500 py-4">No users found.</p>
      )}
    </div>
  );

  const renderPosts = () => (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 flex-wrap">
          {POST_STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setPostStatusFilter(filter.value)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                postStatusFilter === filter.value
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => loadPosts(postStatusFilter)}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-sm hover:bg-slate-800 transition"
        >
          <FiRefreshCw />
          Refresh
        </button>
      </div>
      <div className="grid gap-4">
        {posts.map((post) => (
          <div key={post.id} className="rounded-2xl border border-slate-100 p-5 shadow-sm bg-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">{post.category || 'General'}</p>
                <h3 className="text-lg font-semibold text-slate-900">{post.title || 'Untitled Post'}</h3>
                <p className="text-sm text-slate-600 line-clamp-3 mt-1">{post.description}</p>
                <div className="mt-3 text-xs text-slate-500 space-x-3">
                  <span>Author: {post.author_name || 'Unknown'}</span>
                  <span>Status: {post.status}</span>
                  <span>Reports: {post.reports_count ?? 0}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => handleModeratePost(post.id, 'delete')}
                  className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                >
                  <FiTrash2 /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {loading.posts && <p className="text-center text-sm text-slate-500 py-4">Loading posts…</p>}
      {!loading.posts && posts.length === 0 && (
        <p className="text-center text-sm text-slate-500 py-4">No posts match this filter.</p>
      )}
    </div>
  );

  const renderContent = () => (
    <div className="space-y-6">
      {/* Content Sub-tabs */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-2">
        {CONTENT_TABS.map((tab) => {
          const isActive = contentTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setContentTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                isActive ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-600 hover:bg-white/70'
              }`}
            >
              <Icon />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content based on sub-tab */}
      {contentTab === 'posts' && renderPosts()}
      {contentTab === 'comments' && renderComments()}
    </div>
  );

  const renderComments = () => {
    console.log('Comments state:', comments); // Debug log
    return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 flex-wrap">
          {COMMENT_STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setCommentStatusFilter(filter.value)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                commentStatusFilter === filter.value
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => loadComments(commentStatusFilter)}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-sm hover:bg-slate-800 transition"
        >
          <FiRefreshCw />
          Refresh
        </button>
      </div>
      <div className="grid gap-4">
        {comments.map((comment) => (
          <div key={comment.id} className="rounded-2xl border border-slate-100 p-5 shadow-sm bg-white">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <p className="text-xs uppercase tracking-wide text-slate-400">Comment #{comment.id}</p>
                <h3 className="text-lg font-semibold text-slate-900 mt-1">
                  Comment by {comment.user_name || 'Unknown User'}
                </h3>
                <p className="text-sm text-slate-600 line-clamp-3 mt-2">{comment.content}</p>
                <div className="mt-3 text-xs text-slate-500 space-x-3">
                  <span>Post: {comment.post_title || 'Untitled Post'}</span>
                  <span>Date: {new Date(comment.created_at).toLocaleDateString()}</span>
                  <span>Email: {comment.user_email || 'N/A'}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => handleModerateComment(comment.id, 'delete')}
                  className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                >
                  <FiTrash2 /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {loading.comments && <p className="text-center text-sm text-slate-500 py-4">Loading comments…</p>}
      {!loading.comments && comments.length === 0 && (
        <p className="text-center text-sm text-slate-500 py-4">No comments found.</p>
      )}
    </div>
  );
};

  const renderReports = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm text-gray-500">
            Review pending reports, dismiss invalid ones, or take action immediately.
          </p>
          <div className="flex gap-4 mt-2">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-amber-500"></div>
              <span className="text-xs text-gray-600">Pending</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <span className="text-xs text-gray-600">Dismissed</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <span className="text-xs text-gray-600">Action Taken</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={loadReports}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-sm hover:bg-slate-800 transition-all hover:scale-105"
        >
          <FiRefreshCw className={loading.reports ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>
      <div className="grid gap-4">
        {reports.map((report) => {
          const isPending = report.status === 'pending';
          const isDismissed = report.status === 'rejected';
          const isActionTaken = report.status === 'approved';
          const isDismissing = reportActions[report.id]?.reject;
          const isDeleting = reportActions[report.id]?.delete_post;
          
          return (
            <div 
              key={report.id} 
              className={`rounded-2xl border p-5 shadow-sm transition-all duration-300 ${
                isDismissed 
                  ? 'bg-green-50 border-green-200 opacity-75' 
                  : isActionTaken 
                    ? 'bg-red-50 border-red-200 opacity-75'
                    : 'bg-white border-slate-100 hover:shadow-md'
              }`}
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${
                      isPending ? 'bg-amber-500' : 
                      isDismissed ? 'bg-green-500' : 
                      'bg-red-500'
                    }`}></div>
                    <h3 className={`text-lg font-semibold ${
                      isPending ? 'text-slate-900' : 
                      isDismissed ? 'text-green-800' : 
                      'text-red-800'
                    }`}>
                      Report #{report.id}
                    </h3>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      isPending 
                        ? 'bg-amber-100 text-amber-700' 
                        : isDismissed 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-red-100 text-red-700'
                    }`}>
                      {isPending ? 'Pending' : isDismissed ? 'Dismissed' : 'Action Taken'}
                    </span>
                  </div>
                  <span className="text-xs uppercase tracking-wide text-slate-400">
                    Post ID: {report.post_id}
                  </span>
                </div>
                
                <div className="space-y-2">
                  <p className="text-sm text-slate-600">
                    <strong>Reason:</strong> {report.reason}
                  </p>
                  <p className="text-xs text-slate-500">
                    Reporter: {report.reporter_name || 'Unknown'} · Post: {report.post_title || 'Untitled'}
                  </p>
                  {report.reviewed_at && (
                    <p className="text-xs text-slate-500 italic">
                      Reviewed {new Date(report.reviewed_at * 1000).toLocaleString()}
                    </p>
                  )}
                </div>
                
                {isPending && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => loadPostDetails(report.post_id)}
                      className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all bg-blue-50 text-blue-600 hover:bg-blue-100 hover:scale-105"
                    >
                      <FiInfo />
                      Post Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportAction(report.id, 'rejected', 'reject')}
                      disabled={isDismissing || isDeleting}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                        isDismissing
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:scale-105'
                      }`}
                    >
                      {isDismissing ? (
                        <>
                          <div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                          Dismissing...
                        </>
                      ) : (
                        <>
                          <FiXCircle />
                          Dismiss
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportAction(report.id, 'approved', 'delete_post')}
                      disabled={isDismissing || isDeleting}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                        isDeleting
                          ? 'bg-red-100 text-red-400 cursor-not-allowed'
                          : 'bg-red-50 text-red-600 hover:bg-red-100 hover:scale-105'
                      }`}
                    >
                      {isDeleting ? (
                        <>
                          <div className="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin"></div>
                          Removing...
                        </>
                      ) : (
                        <>
                          <FiTrash2 />
                          Remove Post
                        </>
                      )}
                    </button>
                  </div>
                )}
                
                {!isPending && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => loadPostDetails(report.post_id)}
                      className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all bg-blue-50 text-blue-600 hover:bg-blue-100 hover:scale-105"
                    >
                      <FiInfo />
                      Post Details
                    </button>
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                      isDismissed 
                        ? 'bg-green-100 text-green-700' 
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {isDismissed ? (
                        <>
                          <FiCheckCircle />
                          Dismissed
                        </>
                      ) : (
                        <>
                          <FiXCircle />
                          Action Taken
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {loading.reports && (
        <div className="text-center py-8">
          <div className="inline-flex items-center gap-2 text-sm text-slate-500">
            <div className="w-4 h-4 border-2 border-slate-300 border-t-transparent rounded-full animate-spin"></div>
            Loading reports…
          </div>
        </div>
      )}
      {!loading.reports && reports.length === 0 && (
        <div className="text-center py-8">
          <div className="inline-flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
              <FiAlertTriangle className="text-slate-400" size={20} />
            </div>
            <p className="text-sm text-slate-500">No reports found.</p>
          </div>
        </div>
      )}
    </div>
  );

  const renderEvents = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm text-gray-500">
            Create and manage events that appear in the Home Page Events Card.
          </p>
          <p className="text-xs text-gray-400 mt-1">Events automatically expire based on the duration you set.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowEventForm(true);
            setEditingEvent(null);
            setEventFormData({
              title: '',
              description: '',
              event_date: '',
              location: '',
              icon: '📌',
              duration_hours: 24
            });
          }}
          className="inline-flex items-center gap-2 rounded-full bg-blue-600 text-white px-4 py-2 text-sm hover:bg-blue-700 transition"
        >
          <FiCalendar /> Create Event
        </button>
      </div>

      {showEventForm && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900">
              {editingEvent ? 'Edit Event' : 'Create New Event'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowEventForm(false);
                setEditingEvent(null);
              }}
              className="text-gray-500 hover:text-gray-700"
            >
              <FiX size={20} />
            </button>
          </div>

          <form onSubmit={handleCreateEvent} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Event Title *
              </label>
              <input
                type="text"
                value={eventFormData.title}
                onChange={(e) => setEventFormData({ ...eventFormData, title: e.target.value })}
                placeholder="e.g., Campus Orientation"
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                maxLength={255}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                value={eventFormData.description}
                onChange={(e) => setEventFormData({ ...eventFormData, description: e.target.value })}
                placeholder="Event details..."
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                rows={3}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Event Date & Time *
              </label>
              <input
                type="datetime-local"
                value={eventFormData.event_date}
                onChange={(e) => setEventFormData({ ...eventFormData, event_date: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
              />
              <p className="text-xs text-gray-500 mt-1">Event will automatically disappear when this date and time arrives</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={eventFormData.location}
                  onChange={(e) => setEventFormData({ ...eventFormData, location: e.target.value })}
                  placeholder="e.g., Main Hall"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Icon Emoji
                </label>
                <input
                  type="text"
                  value={eventFormData.icon}
                  onChange={(e) => setEventFormData({ ...eventFormData, icon: e.target.value.slice(0, 2) })}
                  placeholder="📌"
                  maxLength={2}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-4">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-700 transition"
              >
                {editingEvent ? 'Update Event' : 'Create Event'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowEventForm(false);
                  setEditingEvent(null);
                }}
                className="flex-1 rounded-lg border border-gray-300 text-slate-700 px-4 py-2 text-sm font-semibold hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setEventStatusFilter('all')}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
            eventStatusFilter === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All Events
        </button>
        <button
          type="button"
          onClick={() => setEventStatusFilter('active')}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
            eventStatusFilter === 'active'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Active
        </button>
        <button
          type="button"
          onClick={() => setEventStatusFilter('expired')}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
            eventStatusFilter === 'expired'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Expired
        </button>
        <button
          type="button"
          onClick={() => loadEvents(eventStatusFilter)}
          className="ml-auto inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-sm hover:bg-slate-800 transition"
        >
          <FiRefreshCw /> Refresh
        </button>
      </div>

      <div className="grid gap-4">
        {events.map((event) => (
          <div key={event.id} className="rounded-2xl border border-slate-100 p-5 shadow-sm bg-white">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">{event.icon || '📌'}</span>
                  <h3 className="text-lg font-semibold text-slate-900">{event.title}</h3>
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                      event.is_expired || (event.expires_at && new Date(event.expires_at) < new Date())
                        ? 'bg-gray-100 text-gray-700'
                        : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {event.is_expired || (event.expires_at && new Date(event.expires_at) < new Date())
                      ? 'Expired'
                      : 'Active'}
                  </span>
                </div>
                {event.description && (
                  <p className="text-sm text-slate-600 line-clamp-2 mb-2">{event.description}</p>
                )}
                <div className="text-xs text-slate-500 space-y-1">
                  <p>
                    <strong>Date:</strong> {new Date(event.event_date * 1000).toLocaleString()}
                  </p>
                  {event.location && (
                    <p>
                      <strong>Location:</strong> {event.location}
                    </p>
                  )}
                  <p>
                    <strong>Created by:</strong> {event.created_by_name || 'Unknown'} on{' '}
                    {new Date(event.created_at).toLocaleDateString()}
                  </p>
                  {event.expires_at && (
                    <p>
                      <strong>Expires:</strong> {new Date(event.expires_at).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => handleEditEvent(event)}
                  className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-100"
                >
                  <FiEdit2 size={14} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(event.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                >
                  <FiTrash2 size={14} /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {loading.events && <p className="text-center text-sm text-slate-500 py-4">Loading events…</p>}
      {!loading.events && events.length === 0 && (
        <p className="text-center text-sm text-slate-500 py-4">No events found. Create one to get started!</p>
      )}
    </div>
  );

  const renderActionLogs = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-gray-500">
          View all admin actions including user suspensions, reinstatements, and role changes.
        </p>
        <button
          type="button"
          onClick={loadActionLogs}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-sm hover:bg-slate-800 transition"
        >
          <FiRefreshCw />
          Refresh
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-100 shadow-sm">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Action</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Admin</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">User</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Reason</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(actionLogs || []).map((log) => (
              <tr key={log.id}>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      log.action === 'suspend'
                        ? 'bg-red-100 text-red-700'
                        : log.action === 'reinstate'
                        ? 'bg-emerald-100 text-emerald-700'
                        : log.action === 'role_change'
                        ? 'bg-purple-100 text-purple-700'
                        : log.action === 'delete'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {log.action === 'suspend' && <FiLock size={12} />}
                    {log.action === 'reinstate' && <FiUnlock size={12} />}
                    {log.action === 'role_change' && <FiShield size={12} />}
                    {log.action === 'delete' && <FiTrash2 size={12} />}
                    {log.action.charAt(0).toUpperCase() + log.action.slice(1).replace('_', ' ')}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="font-semibold text-slate-900">{log.admin_name || 'Unknown'}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900">{log.user_name || 'Unknown'}</span>
                    <span className="text-xs text-slate-500">{log.user_email || ''}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  <div className="text-xs">
                    {log.action === 'role_change' && log.old_role && log.new_role ? (
                      <span>
                        {log.old_role} → {log.new_role}
                      </span>
                    ) : (
                      <span>{log.reason || '—'}</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-500 text-xs">
                  {new Date(log.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {loading.actionLogs && <p className="text-center text-sm text-slate-500 py-4">Loading action logs…</p>}
      {!loading.actionLogs && actionLogs.length === 0 && (
        <p className="text-center text-sm text-slate-500 py-4">No admin actions recorded.</p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white">
      <div className="mx-auto w-full max-w-6xl px-6 py-10">
        <header className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-white/60">Admin Console</p>
              <h1 className="text-3xl font-semibold">
                Welcome back, <span className="text-rose-300">{user?.displayName || 'Admin'}</span>
              </h1>
              <p className="text-sm text-white/70">
                You have full access to manage users, posts, and community reports.
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <FiLogOut /> Sign out
            </button>
          </div>
          <div className="flex justify-center">
            <div className="grid gap-4 grid-cols-1 md:grid-cols-3 max-w-4xl w-full">
              {statsCards.length === 0 && loading.stats && (
                <p className="col-span-full text-sm text-white/70 text-center">Loading analytics…</p>
              )}
              {statsCards.map((card) => (
                <StatCard key={card.label} {...card} />
              ))}
            </div>
          </div>
        </header>

        <section className="mt-10">
          <div className="flex flex-wrap gap-3 rounded-2xl border border-white/10 bg-white/5 p-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    isActive ? 'bg-white text-slate-900 shadow-lg' : 'text-white/70 hover:bg-white/10'
                  }`}
                >
                  <Icon />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-3xl bg-white p-8 shadow-2xl">
            {activeTab === 'users' && renderUsers()}
            {activeTab === 'content' && renderContent()}
            {activeTab === 'reports' && renderReports()}
            {activeTab === 'events' && renderEvents()}
            {activeTab === 'action-logs' && renderActionLogs()}
          </div>
        </section>
      </div>

      {/* Post Details Modal */}
      {showPostModal && selectedPost && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">Post Details</h2>
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <FiX className="w-5 h-5 text-slate-500" />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Author Information */}
              <div className="bg-slate-50 rounded-xl p-4">
                <h3 className="font-semibold text-slate-900 mb-3">Author Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-500">Name:</span>
                    <p className="font-medium text-slate-900">{selectedPost.author_name || 'Unknown'}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Email:</span>
                    <p className="font-medium text-slate-900">{selectedPost.author_email || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Status:</span>
                    <p className={`font-medium ${
                      selectedPost.author_status === 'suspended' 
                        ? 'text-red-600' 
                        : 'text-green-600'
                    }`}>
                      {selectedPost.author_status === 'suspended' ? 'Suspended' : 'Active'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Post ID:</span>
                    <p className="font-medium text-slate-900">{selectedPost.id}</p>
                  </div>
                </div>
              </div>

              {/* Post Content */}
              <div className="bg-slate-50 rounded-xl p-4">
                <h3 className="font-semibold text-slate-900 mb-3">Post Content</h3>
                <div className="space-y-3">
                  {selectedPost.title && (
                    <div>
                      <span className="text-slate-500 text-sm">Title:</span>
                      <p className="font-medium text-slate-900">{selectedPost.title}</p>
                    </div>
                  )}
                  {selectedPost.content && (
                    <div>
                      <span className="text-slate-500 text-sm">Content:</span>
                      <p className="text-slate-900 whitespace-pre-wrap">{selectedPost.content}</p>
                    </div>
                  )}
                  {selectedPost.category && (
                    <div>
                      <span className="text-slate-500 text-sm">Category:</span>
                      <p className="font-medium text-slate-900 capitalize">{selectedPost.category}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Post Images - Enhanced Gallery */}
              {selectedPost.images && selectedPost.images.length > 0 && (
                <div className="bg-slate-50 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-slate-900">Images</h3>
                    <span className="text-xs text-slate-500 bg-slate-200 px-2 py-1 rounded-full">
                      {selectedPost.images.length} {selectedPost.images.length === 1 ? 'image' : 'images'}
                    </span>
                  </div>
                  
                  {/* Image Grid with Enhanced Previews */}
                  <div className={`grid gap-4 ${
                    selectedPost.images.length === 1 ? 'grid-cols-1' :
                    selectedPost.images.length === 2 ? 'grid-cols-2' :
                    'grid-cols-2 lg:grid-cols-3'
                  }`}>
                    {selectedPost.images.map((image, index) => (
                      <div key={index} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-lg transition-all duration-300">
                        {/* Image Container */}
                        <div className="aspect-square relative overflow-hidden bg-slate-100">
                          <img
                            src={`${FILES_URL}${image}`}
                            alt={`Post image ${index + 1}`}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                          />
                          
                          {/* Overlay with Actions */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute bottom-0 left-0 right-0 p-3 text-white">
                              <p className="text-xs font-medium mb-2">Image {index + 1}</p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => openImageViewer(selectedPost.images, index)}
                                  className="flex-1 bg-white/20 backdrop-blur-sm px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-white/30 transition-colors flex items-center justify-center gap-1"
                                >
                                  <FiEye size={12} />
                                  View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => window.open(`${FILES_URL}${image}`, '_blank')}
                                  className="bg-white/20 backdrop-blur-sm px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-white/30 transition-colors"
                                  title="Open in new tab"
                                >
                                  <FiExternalLink size={12} />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Quick View Badge */}
                          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="bg-black/70 text-white px-2 py-1 rounded-lg text-xs font-medium">
                              Click to view
                            </div>
                          </div>
                        </div>

                        {/* Image Info Bar */}
                        <div className="p-2 bg-slate-50 border-t border-slate-200">
                          <div className="flex items-center justify-between text-xs text-slate-600">
                            <span>Image {index + 1}</span>
                            <button
                              type="button"
                              onClick={() => openImageViewer(selectedPost.images, index)}
                              className="text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
                            >
                              <FiZoomIn size={10} />
                              Expand
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Gallery Actions */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openImageViewer(selectedPost.images, 0)}
                      className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                    >
                      <FiMaximize2 size={16} />
                      Open Gallery View
                    </button>
                    <div className="text-xs text-slate-500 flex items-center gap-1 px-3 py-2">
                      <FiInfo size={12} />
                      Click any image for full-screen viewing with zoom
                    </div>
                  </div>
                </div>
              )}

              {/* Report Information */}
              <div className="bg-slate-50 rounded-xl p-4">
                <h3 className="font-semibold text-slate-900 mb-3">Report Information</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-slate-500">Total Reports:</span>
                    <p className="font-medium text-slate-900">{selectedPost.report_count || 0}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Report Reasons:</span>
                    <p className="font-medium text-slate-900">{selectedPost.report_reasons || 'None'}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Post Status:</span>
                    <p className={`font-medium capitalize ${
                      selectedPost.status === 'hidden' 
                        ? 'text-red-600' 
                        : selectedPost.status === 'open'
                          ? 'text-green-600'
                          : 'text-slate-600'
                    }`}>
                      {selectedPost.status || 'unknown'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Created:</span>
                    <p className="font-medium text-slate-900">
                      {selectedPost.created_at 
                        ? new Date(selectedPost.created_at * 1000).toLocaleString()
                        : 'Unknown'
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Premium Image Viewer Lightbox */}
      {imageViewer.open && (
        <div className="fixed inset-0 bg-black/95 z-[100] flex items-center justify-center">
          {/* Close Button */}
          <button
            type="button"
            onClick={closeImageViewer}
            className="absolute top-4 right-4 z-10 bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
          >
            <FiX size={24} />
          </button>

          {/* Image Counter */}
          <div className="absolute top-4 left-4 z-10 bg-black/50 text-white px-4 py-2 rounded-full text-sm font-medium">
            {imageViewer.currentIndex + 1} / {imageViewer.images.length}
          </div>

          {/* Navigation Arrows */}
          {imageViewer.images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => navigateImage('prev')}
                className="absolute left-4 z-10 bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
              >
                <FiChevronLeft size={24} />
              </button>
              <button
                type="button"
                onClick={() => navigateImage('next')}
                className="absolute right-4 z-10 bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
              >
                <FiChevronRight size={24} />
              </button>
            </>
          )}

          {/* Main Image Container */}
          <div className="relative max-w-[90vw] max-h-[90vh] flex items-center justify-center">
            <img
              src={imageViewer.images[imageViewer.currentIndex]}
              alt={`Image ${imageViewer.currentIndex + 1}`}
              className="max-w-full max-h-full object-contain transition-transform duration-200"
              style={{
                transform: `scale(${imageViewer.zoom})`,
                cursor: imageViewer.zoom > 1 ? 'move' : 'default'
              }}
            />
          </div>

          {/* Zoom Controls */}
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 z-10 bg-black/50 backdrop-blur-sm rounded-full p-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleZoom(-0.25)}
              disabled={imageViewer.zoom <= 0.5}
              className="text-white p-2 rounded-full hover:bg-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Zoom out (-)"
            >
              <FiZoomOut size={20} />
            </button>
            
            <div className="text-white text-sm font-medium px-3 min-w-[60px] text-center">
              {Math.round(imageViewer.zoom * 100)}%
            </div>
            
            <button
              type="button"
              onClick={() => handleZoom(0.25)}
              disabled={imageViewer.zoom >= 3}
              className="text-white p-2 rounded-full hover:bg-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Zoom in (+)"
            >
              <FiZoomIn size={20} />
            </button>
            
            <div className="w-px h-6 bg-white/30 mx-1" />
            
            <button
              type="button"
              onClick={resetZoom}
              className="text-white p-2 rounded-full hover:bg-white/20 transition-colors"
              title="Reset zoom (0)"
            >
              <FiMinimize2 size={20} />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="absolute bottom-4 right-4 z-10 flex gap-2">
            <button
              type="button"
              onClick={() => window.open(imageViewer.images[imageViewer.currentIndex], '_blank')}
              className="bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
              title="Open in new tab"
            >
              <FiExternalLink size={20} />
            </button>
          </div>

          {/* Keyboard Shortcuts Help */}
          <div className="absolute bottom-4 left-4 z-10 bg-black/50 text-white p-3 rounded-lg text-xs">
            <div className="font-medium mb-1">Keyboard Shortcuts:</div>
            <div className="space-y-1 text-white/80">
              <div>← → Navigate images</div>
              <div>+ - Zoom in/out</div>
              <div>0 Reset zoom</div>
              <div>ESC Close</div>
            </div>
          </div>

          {/* Thumbnail Strip */}
          {imageViewer.images.length > 1 && (
            <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 z-10 flex gap-2 bg-black/50 backdrop-blur-sm rounded-full p-2">
              {imageViewer.images.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setImageViewer(prev => ({ ...prev, currentIndex: index, zoom: 1, position: { x: 0, y: 0 } }))}
                  className={`w-8 h-8 rounded-full overflow-hidden transition-all ${
                    index === imageViewer.currentIndex 
                      ? 'ring-2 ring-white scale-110' 
                      : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={imageViewer.images[index]}
                    alt={`Thumbnail ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
