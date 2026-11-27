/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    screens: {
      'xs': '475px',
      'sm': '640px',
      'md': '768px',
      'lg': '1024px',
      'xl': '1280px',
      '2xl': '1536px',
    },
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Base
        base: {
          900: '#0D0D0D',
          800: '#111118',
          700: '#1A1A2E',
          600: '#16213E',
          500: '#1E1E3F',
        },
        // Surface
        surface: {
          DEFAULT: '#1A1A2E',
          raised: '#202040',
          overlay: '#16213E',
        },
        // Border
        border: {
          DEFAULT: '#2A2A4A',
          subtle: '#222238',
          focus: '#FF6B9D',
        },
        // Brand
        pink: {
          DEFAULT: '#FF6B9D',
          light: '#FF8CB4',
          dark: '#E55A8A',
          glow: 'rgba(255, 107, 157, 0.3)',
        },
        purple: {
          DEFAULT: '#C77DFF',
          light: '#D99DFF',
          dark: '#A855F7',
          glow: 'rgba(199, 125, 255, 0.3)',
        },
        // Status
        online: '#4ADE80',
        away: '#FBBF24',
        offline: '#4A4A6A',
        // Semantic
        success: '#22C55E',
        danger: '#EF4444',
        warning: '#F59E0B',
        info: '#6366F1',
        // Text
        text: {
          primary: '#F0F0F0',
          secondary: '#A0A0B8',
          muted: '#5A5A7A',
        },
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #FF6B9D 0%, #C77DFF 100%)',
        'brand-gradient-soft': 'linear-gradient(135deg, rgba(255,107,157,0.15) 0%, rgba(199,125,255,0.15) 100%)',
        'room-ambient': 'radial-gradient(ellipse at 20% 50%, rgba(255,107,157,0.07) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(199,125,255,0.07) 0%, transparent 60%)',
        'auth-ambient': 'radial-gradient(ellipse at 30% 20%, rgba(255,107,157,0.12) 0%, transparent 50%), radial-gradient(ellipse at 70% 80%, rgba(199,125,255,0.12) 0%, transparent 50%)',
      },
      boxShadow: {
        'glow-pink': '0 0 20px rgba(255, 107, 157, 0.4)',
        'glow-purple': '0 0 20px rgba(199, 125, 255, 0.4)',
        'glow-sm': '0 0 12px rgba(255, 107, 157, 0.25)',
        'card': '0 4px 24px rgba(0, 0, 0, 0.4)',
        'card-hover': '0 8px 40px rgba(0, 0, 0, 0.6)',
        'modal': '0 16px 64px rgba(0, 0, 0, 0.7)',
      },
      animation: {
        'presence-pulse': 'presence-pulse 2s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
        'fade-in': 'fade-in 0.25s ease-out',
        'slide-up': 'slide-up 0.3s ease-out',
        'scale-in': 'scale-in 0.2s ease-out',
        'typing': 'typing 1.2s ease-in-out infinite',
        'spin-slow': 'spin 3s linear infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        'presence-pulse': {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.3)', opacity: '0.7' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'typing': {
          '0%, 60%, 100%': { transform: 'translateY(0)' },
          '30%': { transform: 'translateY(-6px)' },
        },
        'shimmer': {
          from: { backgroundPosition: '200% 0' },
          to: { backgroundPosition: '-200% 0' },
        },
      },
      borderRadius: {
        '4xl': '2rem',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'out-quart': 'cubic-bezier(0.25, 1, 0.5, 1)',
      },
    },
  },
  plugins: [
    function ({ addUtilities }) {
      addUtilities({
        '.scrollbar-hide': {
          '-ms-overflow-style': 'none',
          'scrollbar-width': 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        },
      });
    },
  ],
}
