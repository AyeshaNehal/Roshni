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
        lg: '20px',
      },
      boxShadow: {
        card: 'var(--shadow)',
        subtle: 'var(--shadow-subtle)',
        focus: 'var(--focus)',
      },
      fontFamily: {
        serif: ['"Fraunces"', 'Georgia', '"Noto Naskh Arabic"', 'serif'],
        display: ['"Fraunces"', '"DM Sans"', '"Noto Naskh Arabic"', 'serif'],
        sans: ['"DM Sans"', '"Noto Naskh Arabic"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        urdu: ['"Noto Naskh Arabic"', 'serif'],
        nastaliq: ['"Noto Nastaliq Urdu"', '"Noto Naskh Arabic"', 'serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
