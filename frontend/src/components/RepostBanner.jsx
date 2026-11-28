import React from 'react';
import { FiRepeat } from 'react-icons/fi';

/**
 * RepostBanner Component
 * 
 * Displays a banner showing who reposted a post, styled like LinkedIn.
 * Shows reposting user(s) names with a repost icon.
 * 
 * @param {Object} props
 * @param {string|Array} props.repostedBy - Name of user who reposted OR array of reposters
 * @param {number|Array} props.repostedById - ID of user who reposted OR array of reposters
 * @param {Function} props.onRepostingUserClick - Callback when clicking reposting user
 * @returns {JSX.Element}
 */
export default function RepostBanner({ repostedBy, repostedById, onRepostingUserClick }) {
  // Handle both old format (single name) and new format (array of reposters)
  const getRepostDisplay = () => {
    if (Array.isArray(repostedBy) && repostedBy.length > 0) {
      // New format: array of reposters
      const names = repostedBy.map(r => r.display_name || r.name);
      if (names.length === 1) {
        return `${names[0]} reposted this`;
      } else if (names.length === 2) {
        return `${names[0]} & ${names[1]} reposted this`;
      } else if (names.length >= 3) {
        return `${names[0]} & ${names[1]} reposted this`;
      }
    } else if (repostedBy && typeof repostedBy === 'string') {
      // Old format: single name (backward compatibility)
      return `${repostedBy} reposted this`;
    }
    return null;
  };

  const displayText = getRepostDisplay();
  if (!displayText) return null;

  const getInitials = (name) => (name?.trim()?.[0] || 'U').toUpperCase();
  
  // Get the first name for avatar display
  const getAvatarName = () => {
    if (Array.isArray(repostedBy) && repostedBy.length > 0) {
      return repostedBy[0].display_name || repostedBy[0].name;
    } else if (repostedBy && typeof repostedBy === 'string') {
      return repostedBy;
    }
    return null;
  };

  const avatarName = getAvatarName();

  return (
    <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
      <FiRepeat className="w-4 h-4 text-gray-500 flex-shrink-0" />
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={() => {
            // Handle click for both single and multiple reposters
            if (Array.isArray(repostedById) && repostedById.length > 0) {
              onRepostingUserClick?.(repostedById[0].id || repostedById[0].reposted_by_id);
            } else if (repostedById && typeof repostedById === 'number') {
              onRepostingUserClick?.(repostedById);
            }
          }}
          className="flex items-center gap-2 hover:underline text-sm text-gray-700 font-medium truncate"
          title={displayText}
        >
          {avatarName && (
            <div className="w-5 h-5 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {getInitials(avatarName)}
            </div>
          )}
          <span className="truncate">{displayText}</span>
        </button>
      </div>
    </div>
  );
}
