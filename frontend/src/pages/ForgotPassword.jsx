import React, { useState } from 'react';
import axios from '../api/api';

export default function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    if (!email) {
      setError('Please enter your email address');
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post('/auth/forgot-password', { email });
      console.log('Password reset response:', response.data);

      setMessage(response.data.message || 'Password reset link sent! Please check your email.');
    } catch (err) {
      console.error('Forgot password error:', err);
      setError(err?.response?.data?.error || 'Failed to send reset email');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center gradient-bg py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-white mb-2">🔐 MIU Hub</h2>
          <p className="text-blue-100">Reset Your Password</p>
        </div>

        <div className="bg-white rounded-lg shadow-xl p-8">
          <h3 className="text-2xl font-semibold text-gray-900 text-center mb-4">Forgot Password</h3>

          {error && <div className="bg-red-100 p-3 rounded mb-3 text-red-700">{error}</div>}
          {message && <div className="bg-green-100 p-3 rounded mb-3 text-green-700">{message}</div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                MIU Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="your.name@miuegypt.edu.eg"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white py-2 px-4 rounded-md font-medium"
            >
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              onClick={onBack}
              className="text-blue-500 text-sm hover:text-blue-700"
            >
              ← Back to Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
