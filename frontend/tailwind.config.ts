import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        // Semantic tokens backed by CSS variables (see src/styles/tailwind.css).
        page: 'rgb(var(--color-page) / <alpha-value>)',
        card: 'rgb(var(--color-card) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        fg: 'rgb(var(--color-fg) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        faint: 'rgb(var(--color-faint) / <alpha-value>)',
      },
      boxShadow: {
        soft: '0 1px 2px 0 rgb(0 0 0 / 0.04), 0 1px 3px 0 rgb(0 0 0 / 0.06)',
        card: '0 1px 3px 0 rgb(0 0 0 / 0.06), 0 4px 12px -2px rgb(0 0 0 / 0.06)',
        lift: '0 8px 24px -6px rgb(0 0 0 / 0.12), 0 2px 6px -2px rgb(0 0 0 / 0.08)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-critical': {
          '0%, 100%': {
            backgroundColor: 'rgb(239 68 68 / 0.05)',
            borderColor: 'rgb(239 68 68 / 0.4)',
            boxShadow: '0 0 0 0 rgb(239 68 68 / 0)',
          },
          '50%': {
            backgroundColor: 'rgb(239 68 68 / 0.16)',
            borderColor: 'rgb(239 68 68 / 1)',
            boxShadow: '0 0 0 4px rgb(239 68 68 / 0.18)',
          },
        },
        'highlight-success': {
          '0%, 100%': {
            boxShadow: '0 0 0 0 rgb(34 197 94 / 0.35)',
          },
          '50%': {
            boxShadow: '0 0 0 10px rgb(34 197 94 / 0)',
          },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.15s ease-out',
        'pulse-critical': 'pulse-critical 1.6s ease-in-out infinite',
        'highlight-success': 'highlight-success 1.1s ease-in-out 3',
      },
    },
  },
  plugins: [],
} satisfies Config;
