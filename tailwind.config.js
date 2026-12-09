/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Manrope', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
        },
        canvas: '#F4F5F7',
        ink: '#0F172A',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.05)',
        pop: '0 24px 64px -16px rgba(15, 23, 42, 0.28)',
        glass: '0 8px 32px rgba(15, 23, 42, 0.08)',
        button: '0 1px 2px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255,255,255,0.12)',
      },
    },
  },
  plugins: [],
};
