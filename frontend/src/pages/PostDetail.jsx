import React from 'react';

const FILES_URL = import.meta.env.VITE_FILES_URL || "http://localhost:8000"; // ✅ new base for uploads

export default function PostDetail({ post, onBack }) {
  // ✅ Safe image parsing
  let images = [];
  try {
    images = Array.isArray(post.images)
      ? post.images
      : JSON.parse(post.images || "[]");
  } catch (err) {
    console.error("Invalid images format:", err);
    images = [];
  }

  const createdAt = post.created_at
    ? new Date(post.created_at * 1000).toLocaleString()
    : 'Unknown';

  const handleShare = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    alert('📋 Post link copied to clipboard!');
  };

  const categoryColors = {
    lost_found: 'bg-red-100 text-red-800',
    exchange: 'bg-green-100 text-green-800',
    announcement: 'bg-blue-100 text-blue-800',
    help: 'bg-yellow-100 text-yellow-800',
  };

  return (
    <div className="max-w-3xl mx-auto bg-white rounded-lg shadow-lg p-6 animate-fade-in">
      {/* Back + Share */}
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="text-blue-500 hover:underline">
          ← Back to Posts
        </button>
        <button
          onClick={handleShare}
          className="text-sm bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded"
        >
          🔗 Share
        </button>
      </div>

      {/* Title + Category */}
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold">{post.title}</h1>
        <span
          className={`px-3 py-1 rounded text-xs font-semibold ${
            categoryColors[post.category] || 'bg-gray-100 text-gray-800'
          }`}
        >
          {post.category?.replace('_', ' ').toUpperCase()}
        </span>
      </div>

      {/* Description */}
      <div className="prose mb-6">
        <p>{post.description}</p>
      </div>

      {/* Image gallery */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 mb-6">
          {images.map((img, i) => (
            <img
              key={i}
              src={`${FILES_URL}${img}`} // ✅ FIXED HERE
              alt={`Post image ${i + 1}`}
              className="rounded shadow-sm hover:scale-105 transition-transform"
            />
          ))}
        </div>
      )}

      {/* Post info */}
      <div className="border-t pt-4 text-sm text-gray-600 space-y-2">
        <div>
          <strong>👤 Posted by:</strong> {post.author_name || 'Unknown'}
        </div>
        <div>
          <strong>📍 Location:</strong> {post.location || '—'}
        </div>
        <div>
          <strong>📅 Created at:</strong> {createdAt}
        </div>
        <div>
          <strong>📌 Status:</strong>
          <span
            className={`ml-2 px-2 py-1 rounded text-xs ${
              post.status === 'open'
                ? 'bg-green-100 text-green-800'
                : 'bg-gray-100 text-gray-800'
            }`}
          >
            {post.status}
          </span>
        </div>
      </div>
    </div>
  );
}
