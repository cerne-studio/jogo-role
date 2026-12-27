/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Baloo 2"', 'system-ui', 'sans-serif'],
        sans: ['Geist', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#0A0A0D',
        surface: '#181322',
        elevated: '#211629',
        border: 'rgba(255,255,255,0.08)',
        'border-strong': 'rgba(255,255,255,0.15)',
        primary: '#FAF3DE',
        secondary: '#B3A9BD',
        muted: '#85798F',
        accent: '#C9FA30',
        'accent-glow': 'rgba(201,250,48,.22)',
        lime: { DEFAULT: '#C9FA30' },
        purple: { DEFAULT: '#A740F5' },
        success: '#10b981',
        danger: '#ef4444',
      },
      boxShadow: {
        glow: '0 0 40px -8px var(--tw-shadow-color)',
      },
    },
  },
  plugins: [],
}
