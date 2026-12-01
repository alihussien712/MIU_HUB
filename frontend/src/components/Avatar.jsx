import { useEffect, useState } from 'react';
import { getFullImageUrl } from '../utils/helpers';

const Avatar = ({ user, size = 'md', className = '' }) => {
  const getInitials = (name, email) => {
    if (name) {
      // Get first name only
      const firstName = name.split(' ')[0];
      // Return first letter of first name
      return firstName.charAt(0).toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return '??';
  };

  const getAvatarUrl = () => {
    return user?.avatar ? getFullImageUrl(user.avatar) : null;
  };

  const sizeClasses = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-12 h-12 text-lg',
    xl: 'w-16 h-16 text-xl',
    '2xl': 'w-24 h-24 text-2xl'
  };

  const avatarUrl = getAvatarUrl();
  const initials = getInitials(user?.name || user?.displayName, user?.email);

  // If the image cannot be loaded (404, wrong host...), fall back to initials instead of a broken icon.
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [avatarUrl]);

  return (
    <div className={`relative flex-shrink-0 ${sizeClasses[size]} ${className}`}>
      {avatarUrl && !failed ? (
        <img
          src={avatarUrl}
          alt={`${user?.name || 'User'} avatar`}
          className="w-full h-full rounded-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="w-full h-full rounded-full bg-gradient-to-br from-primary-red to-rose-500 flex items-center justify-center text-white font-semibold">
          {initials}
        </div>
      )}
    </div>
  );
};

export default Avatar;
