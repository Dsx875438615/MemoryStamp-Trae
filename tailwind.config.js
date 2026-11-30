/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f6f2ea',
        ink: '#232019',
        muted: '#7b7265',
        line: '#ddd5c7',
        accent: '#8a5a3b',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        serif: ['Georgia', 'Iowan Old Style', 'Times New Roman', 'serif'],
      },
    },
  },
  plugins: [],
}
