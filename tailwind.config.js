/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#176B62',
        secondary: '#124F49',
        'dark-teal': '#124F49',
        mint: '#E8F5F1',
        surface: '#FFFFFF',
        background: '#F6F8F7',
        ink: '#233431',
        muted: '#71817C',
        border: '#E3EAE6',
        success: '#27865B',
        warning: '#D69A36',
        amber: '#D69A36',
        alert: '#C95353',
        danger: '#C95353',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
