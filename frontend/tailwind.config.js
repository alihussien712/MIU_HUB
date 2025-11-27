/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Enable dark mode with class strategy
  theme: {
    extend: {
      colors: {
        // Primary Colors
        primary: {
          red: '#E50914',    // Primary brand red
          black: '#0D0D0D',  // Primary black for text and headers
        },
        // Secondary Colors
        secondary: {
          white: '#FFFFFF',   // Pure white for backgrounds and text
          softBlack: '#1A1A1A', // Soft black for dark backgrounds
        },
        // Accent Colors
        accent: {
          lightRed: '#FF4D57',  // Hover states, highlights
          neutralGray: '#B3B3B3', // Borders, secondary text
        },
        // Semantic Colors
        success: '#2ECC71',  // Success states
        warning: '#F4B400',  // Warning states
        error: '#D90416',    // Error states
        info: '#3498DB',     // Info states
      },
      // Add custom spacing, typography, etc. here if needed
    },
  },
  plugins: [],
}
