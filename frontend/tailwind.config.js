/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Nix Dreamy Digital World Palette
        nix: {
          bg:        '#171526',
          surface:   '#28233C',
          deep:      '#342A54',
          violet:    '#8975C9',
          lavender:  '#B6A1F5',
          light:     '#D9D1FF',
          pink:      '#F4C9DA',
          text:      '#F8F3FF',
          muted:     '#B9B2CD',
          border:    '#39334F',
        },
        // Keep brand as alias for lavender accent system
        brand: {
          50:  '#f3f0ff',
          100: '#e9e3ff',
          200: '#D9D1FF',
          300: '#c5b8f8',
          400: '#B6A1F5',
          500: '#9d85ef',
          600: '#8975C9',
          700: '#7060b0',
          800: '#342A54',
          900: '#28233C',
          950: '#171526',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['Syne', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'nix-sm':   '0 2px 8px rgba(23, 21, 38, 0.4)',
        'nix-md':   '0 4px 24px rgba(23, 21, 38, 0.5)',
        'nix-lg':   '0 8px 40px rgba(23, 21, 38, 0.6)',
        'nix-glow': '0 0 20px rgba(182, 161, 245, 0.15)',
        'nix-pink': '0 0 20px rgba(244, 201, 218, 0.12)',
        'subtle':   '0 1px 3px 0 rgba(0,0,0,0.05)',
        'card':     '0 4px 6px -1px rgba(0,0,0,0.05)',
        'modal':    '0 20px 25px -5px rgba(0,0,0,0.3)',
      },
      backgroundImage: {
        'nix-gradient':      'linear-gradient(135deg, #171526 0%, #1e1a30 50%, #1a1628 100%)',
        'nix-surface-grad':  'linear-gradient(135deg, #28233C 0%, #2f2948 100%)',
        'nix-lavender-grad': 'linear-gradient(135deg, #B6A1F5 0%, #8975C9 100%)',
        'nix-pink-grad':     'linear-gradient(135deg, #F4C9DA 0%, #e8adc8 100%)',
        'nix-card-grad':     'linear-gradient(145deg, #28233C 0%, #231e38 100%)',
      },
      animation: {
        'fade-in':       'fadeIn 0.3s ease-out',
        'slide-up':      'slideUp 0.35s ease-out',
        'slide-in-left': 'slideInLeft 0.3s ease-out',
        'float':         'float 6s ease-in-out infinite',
        'pulse-soft':    'pulseSoft 3s ease-in-out infinite',
        'glow':          'glow 3s ease-in-out infinite',
        'shimmer':       'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%':   { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%':   { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInLeft: {
          '0%':   { opacity: '0', transform: 'translateX(-12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%':      { transform: 'translateY(-8px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.6' },
          '50%':      { opacity: '1' },
        },
        glow: {
          '0%, 100%': { boxShadow: '0 0 8px rgba(182, 161, 245, 0.2)' },
          '50%':      { boxShadow: '0 0 24px rgba(182, 161, 245, 0.4)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      borderRadius: {
        'nix': '16px',
        'nix-lg': '24px',
        'nix-xl': '32px',
      },
    },
  },
  plugins: [],
}
