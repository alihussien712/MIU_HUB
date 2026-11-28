import React from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from './app';
import './styles.css';
// Entry point for MIU_HUB React app

const root = createRoot(document.getElementById('root'));

root.render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-center"
      toastOptions={{
        duration: 3000,
        style: {
          background: '#0D0D0D',
          color: '#FFFFFF',
          fontWeight: 500,
          borderRadius: '8px',
          padding: '12px 20px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        },
        success: {
          style: {
            background: '#E50914',
            color: '#FFFFFF',
            fontWeight: 600,
          },
          iconTheme: {
            primary: '#FFFFFF',
            secondary: '#E50914',
          },
        },
        error: {
          style: {
            background: '#0D0D0D',
            color: '#FFFFFF',
          },
          iconTheme: {
            primary: '#E50914',
            secondary: '#0D0D0D',
          },
        },
      }}
    />
  </React.StrictMode>
);
