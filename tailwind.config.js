/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        navy: { 950: '#0A1730', 900: '#0F2147', 800: '#172B5C', 700: '#27407A', 500: '#5A6C94', 400: '#8392B3' },
        brand: { 50: '#EFF5FF', 100: '#DCE9FF', 500: '#2F6BFF', 600: '#1F55E6', 700: '#1844BD' },
      },
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem' },
    },
  },
  plugins: [],
};
