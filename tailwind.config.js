/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        rt: {
          red: '#E31E26',
          'red-dark': '#C70F18',
          'red-soft': '#D94049',
          dark: '#0C0D0F',
          surface: '#1A1C1F',
          card: '#17191C',
          paper: '#F7F7F4',
          ink: '#0B0B0C',
          muted: '#A7A9AE',
          'muted-light': '#686865',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
