import React from 'react';

const Skeleton = ({ className = '', ...props }) => (
  <div 
    className={`bg-gray-200 animate-pulse rounded-xl ${className}`}
    {...props}
  />
);

export const PostSkeleton = () => (
  <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md overflow-hidden mb-6">
    {/* Header */}
    <div className="p-4 flex items-center space-x-3">
      <Skeleton className="w-10 h-10 rounded-full" />
      <div className="flex-1">
        <Skeleton className="h-4 w-3/4 mb-1" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
    
    {/* Content */}
    <div className="px-4 pb-4">
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-5/6 mb-4" />
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
    
    {/* Actions */}
    <div className="px-4 py-3 flex space-x-4 border-t border-gray-100 dark:border-gray-700">
      <Skeleton className="h-8 w-20" />
      <Skeleton className="h-8 w-20" />
      <Skeleton className="h-8 w-20" />
    </div>
  </div>
);

export const ProfileSkeleton = () => (
  <div className="space-y-6">
    {/* Cover Photo */}
    <Skeleton className="h-48 w-full rounded-t-xl" />
    
    {/* Profile Info */}
    <div className="px-6 -mt-16 relative">
      <div className="flex items-end space-x-4">
        <Skeleton className="w-32 h-32 rounded-full border-4 border-white dark:border-gray-800" />
        <div className="flex-1">
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      
      {/* Bio */}
      <div className="mt-6 space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-4/6" />
      </div>
      
      {/* Stats */}
      <div className="flex space-x-6 mt-6">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="text-center">
            <Skeleton className="h-6 w-6 mx-auto mb-1" />
            <Skeleton className="h-4 w-16 mx-auto" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const MessageSkeleton = () => (
  <div className="space-y-4">
    {[...Array(5)].map((_, i) => (
      <div key={i} className="flex items-start space-x-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg">
        <Skeleton className="w-12 h-12 rounded-full flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-32 mb-1" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
    ))}
  </div>
);

export const GroupCardSkeleton = () => (
  <div className="space-y-4">
    {[...Array(3)].map((_, i) => (
      <div key={i} className="bg-white dark:bg-gray-800 rounded-xl shadow overflow-hidden">
        <Skeleton className="h-32 w-full" />
        <div className="p-4">
          <Skeleton className="h-6 w-3/4 mb-2" />
          <Skeleton className="h-4 w-1/2 mb-3" />
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-24" />
            <div className="flex -space-x-2">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-800" />
              ))}
            </div>
          </div>
        </div>
      </div>
    ))}
  </div>
);

export default Skeleton;