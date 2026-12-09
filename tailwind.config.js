/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        ink: '#070b18',
        surface: '#0d1426',
        violet: '#8b5cf6',
        sky: '#38bdf8',
      },
    },
  },
  plugins: [],
}
