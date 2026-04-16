/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0B0D18',
        card: 'rgba(23, 25, 41, 0.7)',
        accent: '#5E6AD2',
        accentHover: '#7281F7',
        textMain: '#E8E9FF',
        textMuted: '#9BA1B7',
        borderLayer: 'rgba(255, 255, 255, 0.08)'
      },
      fontFamily: {
        inter: ['Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
