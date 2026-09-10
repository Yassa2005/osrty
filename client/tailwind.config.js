/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
       cream: '#FAF7F0',
parchment: '#F3EDE1',
        ink: '#22262B',
        deepblue: {
          DEFAULT: '#1F3A5F',
          light: '#2E5480',
          dark: '#152A45',
        },
        gold: {
          DEFAULT: '#C9A227',
          light: '#E0BE55',
        },
        burgundy: {
          DEFAULT: '#7A1F2B',
          light: '#9A2F3D',
        },
      },
      fontFamily: {
        display: ['Cairo', 'system-ui', 'sans-serif'],
        body: ['Almarai', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '18px',
      },
    },
  },
  plugins: [],
};
