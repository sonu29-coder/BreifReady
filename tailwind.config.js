/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#172C3B',
        paper: '#F2F8FA',
        ocean: '#25627B',
        blueberry: '#4968C8',
        mint: '#41A995',
        coral: '#ED876E',
        lilac: '#9D81DE',
        aqua: '#83D8E5',
        status: {
          confirmed: '#216449',
          'confirmed-bg': '#E5F7EE',
          unclear: '#8B5C13',
          'unclear-bg': '#FFF5E3',
          missing: '#99473E',
          'missing-bg': '#FFF0EB',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 12px 32px rgba(25, 55, 72, 0.08)',
        card: '0 20px 52px rgba(41, 80, 126, 0.10), 0 3px 10px rgba(55, 112, 142, 0.05)',
        soft: '0 6px 18px rgba(42, 81, 118, 0.06)',
        lift: '0 12px 24px rgba(53, 83, 132, 0.12)',
      },
      keyframes: {
        'rise-in': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'toast-in': {
          '0%': { opacity: '0', transform: 'translateY(12px) scale(0.96)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'highlight-pulse': {
          '0%': { boxShadow: '0 0 0 0 rgba(82, 107, 200, 0.38)' },
          '70%': { boxShadow: '0 0 0 9px rgba(82, 107, 200, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(82, 107, 200, 0)' },
        },
      },
      animation: {
        'rise-in': 'rise-in 480ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 240ms ease-out both',
        'scale-in': 'scale-in 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-right': 'slide-in-right 320ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'toast-in': 'toast-in 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'highlight-pulse': 'highlight-pulse 900ms ease-out 2',
      },
    },
  },
  plugins: [],
};
