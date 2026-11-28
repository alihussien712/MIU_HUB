import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FiMoreHorizontal, FiX } from 'react-icons/fi';
import Avatar from './Avatar';
import api from '../api/api';
import { useToast } from './Toast/Toast';

const PostHeader = ({ 
  post, 
  formatPostDate,
  variant = 'default', // 'default' or 'profile'
  showMoreButton = true,
  onAuthorClick,
  currentUserId
}) => {
  const avatarPadding = variant === 'profile' ? 'p-4' : 'p-3';
  const borderClass = variant === 'profile' ? 'border-b border-gray-100' : '';

  const { showSuccess, showError, showLoading, updateToast } = useToast();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  const isOwner = useMemo(() => {
    if (!currentUserId) return false;
    return String(post?.author_id) === String(currentUserId);
  }, [post?.author_id, currentUserId]);

  const reportedKey = useMemo(() => `miu_reported_post_${post?.id}`, [post?.id]);
  const [hasReported, setHasReported] = useState(false);

  const reportReasons = useMemo(
    () => [
      'Spam',
      'Harassment or hate speech',
      'False information',
      'Inappropriate content',
      'Scam or fraud',
      'Other'
    ],
    []
  );

  useEffect(() => {
    try {
      setHasReported(window.localStorage.getItem(reportedKey) === '1');
    } catch (_) {
      setHasReported(false);
    }
  }, [reportedKey]);

  useEffect(() => {
    if (!isMenuOpen && !isReportModalOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        setIsReportModalOpen(false);
      }
    };

    const handlePointerDown = (e) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target)) return;
      if (buttonRef.current?.contains(target)) return;
      setIsMenuOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isMenuOpen, isReportModalOpen]);

  const openReportModal = () => {
    if (isOwner) {
      showError('You cannot report your own post');
      return;
    }
    if (hasReported) {
      showError('You have already reported this post');
      return;
    }
    setSelectedReason(reportReasons[0] || '');
    setIsReportModalOpen(true);
  };

  const closeReportModal = () => {
    if (isSubmitting) return;
    setIsReportModalOpen(false);
  };

  const submitReport = async () => {
    if (isSubmitting) return;
    if (!post?.id) {
      showError('Unable to report: missing post id');
      return;
    }
    if (!selectedReason) {
      showError('Please select a reason');
      return;
    }

    setIsSubmitting(true);
    const toastId = showLoading('Submitting report...');

    try {
      await api.post('/reports', {
        post_id: post.id,
        reason: selectedReason
      });

      try {
        window.localStorage.setItem(reportedKey, '1');
      } catch (_) {
        // ignore storage errors
      }

      setHasReported(true);
      setIsReportModalOpen(false);
      setIsMenuOpen(false);
      updateToast(toastId, 'success', 'Report submitted. Thank you.');
    } catch (err) {
      const status = err?.response?.status;
      const apiError = err?.response?.data?.error;

      if (status === 400 && apiError?.toLowerCase()?.includes('already reported')) {
        setHasReported(true);
        try {
          window.localStorage.setItem(reportedKey, '1');
        } catch (_) {
          // ignore
        }
        updateToast(toastId, 'error', 'You have already reported this post');
        setIsReportModalOpen(false);
        setIsMenuOpen(false);
      } else if (status === 401) {
        updateToast(toastId, 'error', 'Please log in again to report posts');
      } else if (status === 403) {
        updateToast(toastId, 'error', apiError || 'You are not allowed to report this post');
      } else {
        updateToast(toastId, 'error', apiError || 'Failed to submit report');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Create a user object that the Avatar component expects
  const user = {
    name: post.author_name,
    displayName: post.author_name,
    email: post.author_email,
    avatar: post.author_avatar
  };

  return (
    <div className={`${avatarPadding} flex items-center justify-between ${borderClass}`}>
      <div className="flex items-center">
        <Avatar 
          user={user} 
          size={variant === 'profile' ? 'md' : 'sm'}
          className="mr-3"
        />
        <div>
          <button
            onClick={() => onAuthorClick?.(post.author_id)}
            className="font-semibold text-sm hover:text-primary-red transition-colors text-left"
            title="View profile"
          >
            {post.author_name || 'Anonymous'}
          </button>
          <div className="text-xs text-gray-500">
            {formatPostDate(post.created_at)}
          </div>
        </div>
      </div>
      {showMoreButton && (
        <div className="relative">
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className="text-gray-400 hover:text-gray-600"
            aria-label="More options"
            title="More options"
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
          >
            <FiMoreHorizontal size={20} />
          </button>

          {isMenuOpen && (
            <div
              ref={menuRef}
              role="menu"
              className="absolute right-0 mt-2 w-44 rounded-lg border border-gray-200 bg-white shadow-lg z-50 overflow-hidden"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsMenuOpen(false);
                  openReportModal();
                }}
                disabled={isOwner || hasReported}
                className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                  isOwner || hasReported
                    ? 'text-gray-400 cursor-not-allowed'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
                title={
                  isOwner
                    ? 'You cannot report your own post'
                    : hasReported
                      ? 'Already reported'
                      : 'Report this post'
                }
              >
                Report Post
              </button>
            </div>
          )}
        </div>
      )}

      {isReportModalOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Report post"
        >
          <div
            className="absolute inset-0 bg-black/40"
            onClick={closeReportModal}
          />
          <div className="relative w-[92vw] max-w-md rounded-2xl bg-white shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900">Report Post</h3>
              <button
                type="button"
                onClick={closeReportModal}
                disabled={isSubmitting}
                className="text-gray-400 hover:text-gray-600 disabled:opacity-60"
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="px-5 py-4">
              <p className="text-xs text-gray-600 mb-3">
                Select a reason for reporting this post.
              </p>

              <div className="space-y-2">
                {reportReasons.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-colors ${
                      selectedReason === reason
                        ? 'border-red-200 bg-red-50'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`report-reason-${post?.id}`}
                      value={reason}
                      checked={selectedReason === reason}
                      onChange={() => setSelectedReason(reason)}
                      disabled={isSubmitting}
                    />
                    <span className="text-sm text-gray-800">{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeReportModal}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-full text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitReport}
                disabled={isSubmitting || !selectedReason}
                className="px-4 py-2 rounded-full text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60"
              >
                {isSubmitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PostHeader;
