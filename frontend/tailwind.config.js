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
        darkBg: 'var(--color-bg)',
        accentTeal: 'rgb(var(--color-accent-teal-rgb) / <alpha-value>)',
        accentTealHover: 'rgb(var(--color-accent-teal-hover-rgb) / <alpha-value>)',
        cyberPurple: 'rgb(var(--color-cyber-purple-rgb) / <alpha-value>)',
        cyberBlue: 'rgb(var(--color-cyber-blue-rgb) / <alpha-value>)',
        neonPink: 'rgb(var(--color-neon-pink-rgb) / <alpha-value>)',
        deepObsidian: 'var(--color-obsidian)',
        glassBg: 'var(--color-glass-bg)',
        glassBorder: 'var(--color-glass-border)',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['Fira Code', 'JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'neon-teal': '0 0 10px rgba(0, 245, 200, 0.25)',
        'neon-purple': '0 0 15px rgba(122, 0, 255, 0.2)',
        'neon-cyan': '0 0 10px rgba(0, 212, 255, 0.3)',
      },
      backgroundImage: {
        'grid-pattern': "linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)",
      },
      backgroundSize: {
        'grid-size': '32px 32px',
      },
    },
  },
  plugins: [],
}
