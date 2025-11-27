import React, { useState } from 'react';
import axios from '../api/api';

export default function CreatePost({ onCreated }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'lost_found',
    location: '',
  });
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('location', form.location);

      for (let i = 0; i < images.length; i++) {
        fd.append('images[]', images[i]);
      }

      // 🔧 Fix: do NOT set Content-Type manually;
      // axios + browser will handle multipart boundaries correctly.
      await axios.post('/posts', fd);

      // Reset form on success
      setSuccess(true);
      setForm({
        title: '',
        description: '',
        category: 'lost_found',
        location: '',
      });
      setImages([]);

      // Hide success message and refresh parent if needed
      setTimeout(() => {
        setSuccess(false);
        if (onCreated) onCreated();
      }, 1200);
    } catch (err) {
      console.error('Error creating post:', err);
      alert(err?.response?.data?.error || 'Error creating post');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-lg p-6 animate-fade-in">
      <h2 className="text-2xl font-bold mb-6">Create New Post</h2>

      {success && (
        <div className="bg-green-100 p-3 rounded mb-4 text-green-700">
          Post created successfully!
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        {/* Category */}
        <div>
          <label htmlFor="post-category" className="block mb-1 font-semibold">
            Category
          </label>
          <select
            id="post-category"
            name="category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full px-3 py-2 border rounded"
          >
            <option value="lost_found">Lost &amp; Found</option>
            <option value="exchange">Exchange</option>
            <option value="announcement">Announcement</option>
            <option value="help">Help Request</option>
          </select>
        </div>

        {/* Title */}
        <div>
          <label htmlFor="post-title" className="block mb-1 font-semibold">
            Title
          </label>
          <input
            id="post-title"
            name="title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
            className="w-full px-3 py-2 border rounded"
          />
        </div>

        {/* Description */}
        <div>
          <label htmlFor="post-description" className="block mb-1 font-semibold">
            Description
          </label>
          <textarea
            id="post-description"
            name="description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows="5"
            required
            className="w-full px-3 py-2 border rounded"
          ></textarea>
        </div>

        {/* Location */}
        <div>
          <label htmlFor="post-location" className="block mb-1 font-semibold">
            Location
          </label>
          <input
            id="post-location"
            name="location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="w-full px-3 py-2 border rounded"
          />
        </div>

        {/* Images */}
        <div>
          <label htmlFor="post-images" className="block mb-1 font-semibold">
            Images (optional)
          </label>
          <input
            id="post-images"
            name="images"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setImages(Array.from(e.target.files))}
          />
          {images.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mt-2">
              {images.map((img, idx) => (
                <img
                  key={idx}
                  src={URL.createObjectURL(img)}
                  alt="preview"
                  className="w-full h-24 object-cover rounded"
                />
              ))}
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded"
          >
            {loading ? 'Creating...' : 'Create Post'}
          </button>
        </div>
      </form>
    </div>
  );
}
