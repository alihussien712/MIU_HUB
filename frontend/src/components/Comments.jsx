import React, { useState, useEffect } from 'react';
import axios from '../api/api';
import useAuthStore from '../store/authStore';
import toast from 'react-hot-toast';
import { MessageCircle, Send, Trash2, Clock } from 'lucide-react';
import LoadingSkeleton from './LoadingSkeleton';

// Helper function to format time ago
const formatTimeAgo = (timestamp) => {
  const now = new Date();
  const commentDate = new Date(timestamp * 1000);
  
  // Format the date in Egypt timezone
  const options = { timeZone: 'Africa/Cairo' };
  
  // Calculate time difference in seconds
  const seconds = Math.floor((now - commentDate) / 1000);
  
  if (seconds < 60) return 'Just now';
  
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  
  // For older dates, show the date in Egypt timezone
  return commentDate.toLocaleDateString('en-US', { 
    ...options,
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

const Comments = ({ postId }) => {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuthStore();

  useEffect(() => {
    loadComments();
  }, [postId]);

  const loadComments = async () => {
    try {
      const response = await axios.get(`/comments/${postId}`);
      setComments(response.data);
    } catch (error) {
      toast.error('Failed to load comments');
    } finally {
      setLoading(false);
    }
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || submitting) return;

    setSubmitting(true);
    try {
      await axios.post('/comments', {
        post_id: postId,
        content: newComment.trim(),
      });
      setNewComment('');
      loadComments();
      toast.success('Comment added!');
    } catch (error) {
      toast.error('Failed to add comment');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteComment = async (commentId) => {
    if (!confirm('Delete this comment?')) return;

    try {
      await axios.delete(`/comments/${commentId}`);
      setComments(comments.filter(c => c.id !== commentId));
      toast.success('Comment deleted');
    } catch (error) {
      toast.error('Failed to delete comment');
    }
  };

  if (loading) {
    return (
      <div className="mt-6 border-t pt-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center">
          <MessageCircle className="w-5 h-5 mr-2" />
          Comments
        </h3>
        {[...Array(3)].map((_, i) => (
          <LoadingSkeleton key={i} type="comment" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-6 border-t pt-6">
      <h3 className="text-lg font-semibold mb-4 flex items-center">
        <MessageCircle className="w-5 h-5 mr-2" />
        Comments ({comments.length})
      </h3>

      {/* Add Comment Form */}
      {user && (
        <form onSubmit={submitComment} className="mb-6">
          <div className="flex items-start space-x-3">
            <img
              src={user.avatar || '/default_avatar.png'}
              alt={user.displayName}
              className="w-8 h-8 rounded-full"
            />
            <div className="flex-1">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment..."
                className="w-full p-3 border rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows="3"
              />
              <div className="flex justify-end mt-2">
                <button
                  type="submit"
                  disabled={!newComment.trim() || submitting}
                  className="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4 mr-2" />
                  {submitting ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Comments List */}
      <div className="space-y-4">
        {comments.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="flex items-start space-x-3 border-l-2 border-gray-200 pl-4">
              <img
                src={comment.avatar || '/default-avatar.png'}
                alt={comment.display_name}
                className="w-8 h-8 rounded-full"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="font-medium text-sm">{comment.display_name}</span>
                    {(comment.role === 'admin' || comment.role === 'superadmin' || comment.role === 'moderator') && (
                      <span className="px-2 py-0.5 bg-yellow-400 text-yellow-900 rounded text-xs font-semibold">
                        ADMIN
                      </span>
                    )}
                    <div className="flex items-center text-xs text-gray-500" title={new Date(comment.created_at * 1000).toLocaleString('en-US', {
                      timeZone: 'Africa/Cairo',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true
                    })}>
                      <Clock className="w-3 h-3 mr-1" />
                      {formatTimeAgo(comment.created_at)}
                    </div>
                  </div>
                  {(user?.id === comment.user_id || user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'moderator') && (
                    <button
                      onClick={() => deleteComment(comment.id)}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-gray-700 mt-1">{comment.content}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Comments;
