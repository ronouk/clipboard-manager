/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        border: 'var(--color-border)',
        input: 'var(--color-border)',
        ring: 'var(--color-accent)',
        background: 'var(--color-bg-primary)',
        foreground: 'var(--color-text-primary)',
        muted: {
          DEFAULT: 'var(--color-bg-surface)',
          foreground: 'var(--color-text-muted)',
        },
        primary: {
          DEFAULT: 'var(--color-accent)',
          foreground: '#ffffff',
          50: 'var(--color-bg-primary)',
          100: 'var(--color-bg-surface)',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: 'var(--color-accent)',
          600: 'var(--color-accent-hover)',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
          950: '#052e16',
        },
      },
      fontFamily: {
        sans: ['Poppins', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.6875rem', { lineHeight: '1.5', letterSpacing: '0' }],
        sm: ['0.75rem', { lineHeight: '1.5', letterSpacing: '0' }],
        base: ['0.875rem', { lineHeight: '1.6', letterSpacing: '0' }],
        lg: ['1rem', { lineHeight: '1.5', letterSpacing: '0' }],
        xl: ['1.125rem', { lineHeight: '1.4', letterSpacing: '0' }],
        '2xl': ['1.25rem', { lineHeight: '1.4', letterSpacing: '0' }],
        '3xl': ['1.5rem', { lineHeight: '1.3', letterSpacing: '0' }],
      },
      spacing: {
        xxs: '4px',
        xs: '8px',
        sm: '12px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        '2xl': '48px',
        '3xl': '64px',
      },
      borderRadius: {
        sm: '6px',
        md: '12px',
        lg: '16px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(34, 197, 94, 0.06)',
        md: '0 4px 12px rgba(34, 197, 94, 0.1)',
        lg: '0 8px 24px rgba(34, 197, 94, 0.12)',
        focus: '0 0 0 3px rgba(34, 197, 94, 0.15)',
      },
      transitionDuration: {
        fast: '150ms',
        normal: '200ms',
      },
      transitionTimingFunction: {
        default: 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      backdropBlur: {
        DEFAULT: 'var(--glass-blur)',
        sm: 'var(--glass-blur-sm)',
      },
    },
  },
  plugins: [],
}