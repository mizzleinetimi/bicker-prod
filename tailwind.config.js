/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'bickqr-red': '#FF2A1B',
        'bickqr-yellow': '#FFC400',
        'bickqr-dark': '#0D0D0D',
        'bickqr-red-hover': '#d92115',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};