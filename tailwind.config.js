/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './how-it-works/**/*.html', './privacy/**/*.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f7f3ec',
        cream: '#fbf8f2',
        ink: '#262219',
        muted: '#7a7163',
        line: '#e3dbcd',
        accent: '#a96b4f',
        sage: '#7d8f78',
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        serif: ['Georgia', 'Iowan Old Style', 'Palatino Linotype', 'Times New Roman', 'serif'],
      },
      boxShadow: {
        soft: '0 18px 40px -32px rgba(38,34,25,0.45)',
      },
    },
  },
  plugins: [],
}
