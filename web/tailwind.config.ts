import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        border: 'var(--border)',
        ok: 'var(--ok)',
        critical: 'var(--critical)',
        major: 'var(--major)',
        evidence: 'var(--evidence)',
        primary: {
          DEFAULT: 'var(--primary)',
          strong: 'var(--primary-strong)',
          tint: 'var(--primary-tint)',
          on: 'var(--on-primary)',
        },
      },
      borderRadius: {
        sm: '8px',
        md: '14px',
        lg: '22px',
      },
      boxShadow: {
        card: 'var(--shadow)',
        focus: 'var(--focus)',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', '"Noto Naskh Arabic"', 'system-ui', 'sans-serif'],
        sans: ['Inter', '"Noto Naskh Arabic"', 'system-ui', 'sans-serif'],
        urdu: ['"Noto Naskh Arabic"', 'serif'],
        nastaliq: ['"Noto Nastaliq Urdu"', '"Noto Naskh Arabic"', 'serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
