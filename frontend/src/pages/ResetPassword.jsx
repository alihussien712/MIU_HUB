import React, { useState, useEffect } from 'react';
import axios from '../api/api';

export default function ResetPassword({ onSuccess }) {
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Get token from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  useEffect(() => {
    console.log('Reset password page loaded');
    console.log('Token from URL:', token);
    console.log('Token length:', token ? token.length : 'null');

    if (!token) {
      setError('Invalid reset link. Please request a new password reset.');
    } else {
      setError(''); // Clear any previous errors
    }
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (!form.password || !form.confirmPassword) {
      setError('Please fill in all fields');
      setLoading(false);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long');
      setLoading(false);
      return;
    }

    try {
      console.log('Sending password reset request...');
      console.log('Token being sent:', token);
      console.log('New password length:', form.password.length);

      const response = await axios.post('/auth/reset-password', {
        token: token,
        newPassword: form.password
      });

      console.log('Password reset response:', response.data);

      if (response.data.testMode) {
        setSuccess(response.data.message + ' ' + response.data.note);
      } else {
        setSuccess('Password reset successfully! You can now sign in with your new password.');
      }

      setForm({ password: '', confirmPassword: '' });

      // Call success callback after 3 seconds
      setTimeout(() => {
        if (onSuccess) onSuccess();
      }, 3000);
    } catch (err) {
      console.error('Password reset failed:', err);
      console.error('Full error object:', err);
      console.error('Response data:', err?.response?.data);
      console.error('Response status:', err?.response?.status);
      console.error('Response headers:', err?.response?.headers);

      if (err?.response?.data?.debug) {
        console.error('🔍 DEBUG INFO:', err.response.data.debug);
        console.error('🔍 ERROR MESSAGE:', err.response.data.error);
      }

      // Show debug info in UI for easier reading
      if (err?.response?.data?.debug) {
        setError(
          err?.response?.data?.error +
          '\n\nDebug: ' +
          JSON.stringify(err.response.data.debug, null, 2)
        );
      } else {
        setError(err?.response?.data?.error || 'Failed to reset password');
      }
    }
    setLoading(false);
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center gradient-bg py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="text-center">
            <h2 className="text-4xl font-bold text-white mb-2">MIU Community Hub</h2>
            <p className="text-blue-100">Connect with your MIU community</p>
          </div>
          <div className="bg-white rounded-lg shadow-xl p-8">
            <div className="text-center">
              <div className="text-red-600 mb-4">❌</div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Invalid Reset Link</h3>
              <p className="text-gray-600 mb-4">This password reset link is invalid or has expired.</p>
              <button
                onClick={() => window.location.href = '/'}
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded"
              >
                Back to Login
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center gradient-bg py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-white mb-2">MIU Community Hub</h2>
          <p className="text-blue-100">Reset your password</p>
        </div>

        <div className="bg-white rounded-lg shadow-xl p-8">
          <h3 className="text-2xl font-semibold text-gray-900 text-center mb-4">Reset Password</h3>
          {error && <div className="bg-red-100 p-3 rounded mb-3 text-red-700">{error}</div>}
          {success && <div className="bg-green-100 p-3 rounded mb-3 text-green-700">{success}</div>}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">New Password</label>
              <input
                id="new-password"
                name="newPassword"
                type="password"
                value={form.password}
                onChange={e => setForm({...form, password: e.target.value})}
                className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-blue-500"
                placeholder="Enter new password"
                required
                minLength="6"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
              <input
                id="confirm-new-password"
                name="confirmNewPassword"
                type="password"
                value={form.confirmPassword}
                onChange={e => setForm({...form, confirmPassword: e.target.value})}
                className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-blue-500"
                placeholder="Confirm new password"
                required
                minLength="6"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white py-2 rounded"
            >
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              onClick={() => window.location.href = '/'}
              className="text-blue-500 text-sm hover:text-blue-700"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
