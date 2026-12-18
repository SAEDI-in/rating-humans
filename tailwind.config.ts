import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';
import containerQueries from '@tailwindcss/container-queries';

/* Kinetic Craft design system, ported 1:1 from the Stitch export (the tailwind-config
   script in each screen's code.html under design/stitch). Only the two font families
   point at next/font CSS variables instead of the Google Fonts names. */
const jakarta = ['var(--font-jakarta)', 'Plus Jakarta Sans', 'sans-serif'];
const inter = ['var(--font-inter)', 'Inter', 'sans-serif'];

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#faf8ff',
        'on-primary': '#ffffff',
        'on-primary-fixed-variant': '#003ea8',
        'on-background': '#131b2e',
        surface: '#faf8ff',
        'surface-tint': '#0053db',
        'on-surface': '#131b2e',
        'surface-container-low': '#f2f3ff',
        'outline-variant': '#c3c6d7',
        'surface-variant': '#dae2fd',
        'surface-container': '#eaedff',
        primary: '#004ac6',
        'on-tertiary-fixed-variant': '#005049',
        'on-secondary': '#ffffff',
        'secondary-container': '#645efb',
        'on-tertiary': '#ffffff',
        outline: '#737686',
        'inverse-on-surface': '#eef0ff',
        'secondary-fixed-dim': '#c3c0ff',
        'tertiary-fixed-dim': '#6bd8cb',
        'on-primary-fixed': '#00174b',
        'surface-container-highest': '#dae2fd',
        'surface-bright': '#faf8ff',
        'primary-fixed': '#dbe1ff',
        'surface-dim': '#d2d9f4',
        'tertiary-container': '#007b71',
        'primary-fixed-dim': '#b4c5ff',
        'on-secondary-fixed': '#0f0069',
        'on-secondary-container': '#fffbff',
        'on-error': '#ffffff',
        'surface-container-lowest': '#ffffff',
        'on-tertiary-container': '#b3fff3',
        'on-primary-container': '#eeefff',
        'surface-container-high': '#e2e7ff',
        'on-secondary-fixed-variant': '#3323cc',
        'on-surface-variant': '#434655',
        'inverse-primary': '#b4c5ff',
        error: '#ba1a1a',
        'error-container': '#ffdad6',
        secondary: '#4b41e1',
        'inverse-surface': '#283044',
        'tertiary-fixed': '#89f5e7',
        'primary-container': '#2563eb',
        'on-tertiary-fixed': '#00201d',
        'on-error-container': '#93000a',
        'secondary-fixed': '#e2dfff',
        tertiary: '#006058'
      },
      borderRadius: { DEFAULT: '0.25rem', lg: '0.5rem', xl: '0.75rem', full: '9999px' },
      spacing: {
        'margin-desktop': '2.5rem',
        'space-sm': '0.5rem',
        'gutter-desktop': '1.75rem',
        'space-2xs': '0.25rem',
        'space-xl': '1.75rem',
        'space-lg': '1.25rem',
        'margin-tablet': '1.5rem',
        gutter: '1.25rem',
        margin: '1rem',
        'space-md': '0.75rem',
        'space-xs': '0.375rem',
        'space-2xl': '2.5rem'
      },
      fontFamily: {
        'headline-sm': jakarta,
        'body-sm': inter,
        'mono-metric': inter,
        'headline-lg': jakarta,
        'label-sm': inter,
        'label-md': inter,
        'headline-md': jakarta,
        'headline-lg-mobile': jakarta,
        'display-hero-mobile': jakarta,
        'body-md': inter,
        'body-lg': inter,
        'display-hero': jakarta
      },
      fontSize: {
        'headline-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.01em', fontWeight: '600' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0em', fontWeight: '400' }],
        'mono-metric': ['24px', { lineHeight: '28px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'headline-lg': ['26px', { lineHeight: '32px', letterSpacing: '-0.025em', fontWeight: '700' }],
        'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0.04em', fontWeight: '600' }],
        'label-md': ['13px', { lineHeight: '16px', letterSpacing: '0.01em', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '26px', letterSpacing: '-0.02em', fontWeight: '600' }],
        'headline-lg-mobile': ['22px', { lineHeight: '28px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'display-hero-mobile': ['28px', { lineHeight: '34px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '-0.005em', fontWeight: '400' }],
        'body-lg': ['16px', { lineHeight: '26px', letterSpacing: '-0.01em', fontWeight: '400' }],
        'display-hero': ['36px', { lineHeight: '44px', letterSpacing: '-0.03em', fontWeight: '700' }]
      }
    }
  },
  plugins: [forms, containerQueries]
};

export default config;
