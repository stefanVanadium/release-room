/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#0a5fd8', hover: '#0850b8', soft: '#e6effc' },
        canvas: '#f2efe9',
        ink: { DEFAULT: '#1a1a1a', muted: '#6b6760' },
        line: '#ddd8cf',
      },
      fontFamily: {
        sans: ['Onest', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: { DEFAULT: '0.375rem' },
      height: { row: '50px', control: '36px' },
      minHeight: { row: '50px', control: '36px' },
    },
  },
  plugins: [],
};
