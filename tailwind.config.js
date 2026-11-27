/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF9F6',
        surface: {
          DEFAULT: '#FFFFFF',
          secondary: '#F3F1EC',
        },
        border: {
          DEFAULT: '#E5E2DC',
          hover: '#D1CCC2',
        },
        text: {
          primary: '#1C1917',
          secondary: '#57534E',
        },
        terracotta: {
          DEFAULT: '#C85A32',
          hover: '#B24C26',
          light: '#FDF0EB',
        },
        sage: {
          DEFAULT: '#3D7A5A',
          hover: '#2D6447',
          light: '#EDF5F0',
        },
        ochre: {
          DEFAULT: '#B4690E',
          light: '#FDF6E9',
        },
        rust: {
          DEFAULT: '#B9382C',
          light: '#FCEEEC',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.04)',
        'card-hover': '0 4px 12px -2px rgba(0, 0, 0, 0.06), 0 2px 4px -2px rgba(0, 0, 0, 0.04)',
        'elevated': '0 10px 24px -4px rgba(0, 0, 0, 0.08), 0 4px 8px -4px rgba(0, 0, 0, 0.04)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 200ms ease-out forwards',
      },
    },
  },
  plugins: [],
};
