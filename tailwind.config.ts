import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Calm UI Design Tokens (desain.md)
        'surface-base': '#F9FAF8',
        'surface-card': '#FFFFFF',
        'surface-sky': '#DCEEF8',
        'accent-ketuk': '#E66E45',
        'accent-ketuk-hover': '#D45D35',
        'accent-tenang': '#5E9A7A',
        'accent-tenang-soft': '#DFF0E5',
        'text-primary': '#1F2933',
        'text-secondary': '#52606D',
        'text-muted': '#8294A5',
        'border-soft': '#E4EAE6',
        'emergency-dark': '#121518',
        'emergency-surface': '#1E242B',

        // Landing Page Tokens (Stitch Slonest Montessori Paper-Cut)
        surface: '#FFFFFF',
        'surface-soft': '#F7F8FA',
        'on-surface': '#23272E',
        'on-surface-muted': '#646B75',
        'sky-blue': '#4AA8E8',
        'on-sky-blue': '#0A2538',
        'sky-blue-tint': '#E4F3FD',
        'on-sky-blue-tint': '#163B54',
        'warm-coral': '#FF6B57',
        'on-warm-coral': '#3D0E08',
        'warm-coral-tint': '#FFEAE6',
        'on-warm-coral-tint': '#4A1C15',
        'mint-meadow': '#47B881',
        'on-mint-meadow': '#0A2E1D',
        'mint-meadow-tint': '#E4F7EE',
        'on-mint-meadow-tint': '#133D29',
        'butter-yellow': '#F7C948',
        'on-butter-yellow': '#382A04',
        'butter-yellow-tint': '#FFF6D6',
        'on-butter-yellow-tint': '#423308',
      },
      fontFamily: {
        display: ['var(--font-nunito)', '"Fredoka"', 'sans-serif'],
        headline: ['"Fredoka"', 'var(--font-nunito)', 'sans-serif'],
        sans: ['var(--font-jakarta)', 'sans-serif'],
        body: ['var(--font-jakarta)', 'sans-serif'],
        story: ['var(--font-nunito)', 'sans-serif'],
      },
      borderRadius: {
        sm: '12px',
        DEFAULT: '20px',
        md: '24px',
        lg: '28px',
        xl: '36px',
        '3xl': '24px',
        '2xl': '16px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        section: '96px',
        'page-margin': '48px',
      },
      fontSize: {
        'display-lg': ['56px', { lineHeight: '64px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-lg-mobile': ['32px', { lineHeight: '38px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-lg': ['40px', { lineHeight: '48px', letterSpacing: '-0.25px', fontWeight: '600' }],
        'headline-lg-mobile': ['28px', { lineHeight: '34px', letterSpacing: '0px', fontWeight: '600' }],
        'headline-md': ['28px', { lineHeight: '34px', letterSpacing: '0px', fontWeight: '600' }],
        'headline-sm': ['22px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['16px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['15px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '600' }],
        'label-sm': ['13px', { lineHeight: '18px', letterSpacing: '0.1px', fontWeight: '600' }],
      },
      boxShadow: {
        calm: '0 10px 30px -12px rgba(31, 41, 51, 0.08)',
      },
      transitionTimingFunction: {
        calm: 'cubic-bezier(0.22, 1, 0.36, 1)',
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
      transitionDuration: {
        calm: '600ms',
        'calm-slow': '800ms',
        'state-change': '180ms',
      },
    },
  },
  plugins: [],
};

export default config;

