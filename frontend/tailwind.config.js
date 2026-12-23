/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070b14',
          900: '#0c1322',
          850: '#101a2e',
          800: '#15223c',
          700: '#1f3154',
          600: '#2d4370',
        },
        accent: {
          blue: '#3b82f6',
          emerald: '#10b981',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 4px 24px -6px rgba(0, 0, 0, 0.5)',
        broadcast: '0 0 0 1px rgba(59, 130, 246, 0.14), 0 12px 36px -12px rgba(0, 0, 0, 0.7)',
      },
    },
  },
  plugins: [],
};
