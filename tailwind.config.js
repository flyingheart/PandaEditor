/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'geek': {
          'bg': '#080c0a',
          'card': '#0f1412',
          'border': '#16221b',
          'lightBorder': '#23352b',
          'text': '#b2c0b6',
          'muted': '#596b60',
          'primary': '#52af77',
          'success': '#a3e277',
          'warning': '#e5ad53',
          'danger': '#e8626c',
        }
      },
      fontFamily: {
        'mono': ['Fira Code', 'SF Mono', 'Consolas', 'monospace'],
        'serif': ['Georgia', 'Times New Roman', 'serif'],
      },
      animation: {
        'marquee': 'marquee 25s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        }
      }
    },
  },
  plugins: [],
}
