/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Matched to https://the-masteracademy.com (Space Grotesk headings + Inter body)
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        academy: {
          bg: 'var(--tma-bg)',
          sidebar: 'var(--tma-sidebar)',
          cardTop: 'var(--tma-card-top)',
          cardBottom: 'var(--tma-card-bottom)',
          border: 'var(--tma-border)',
          primary: '#8749df',
          primaryEnd: '#a542d7',
          violet: '#8b5cf6',
          violetEnd: '#a855f7',
          accent: 'var(--tma-accent)',
          text: 'var(--tma-text)',
          muted: 'var(--tma-muted)',
          danger: '#ef4444',
          pill: {
            greenBg: 'var(--tma-pill-green-bg)',
            greenText: 'var(--tma-pill-green-text)',
            amberBg: 'var(--tma-pill-amber-bg)',
            amberText: 'var(--tma-pill-amber-text)',
            greyBg: 'var(--tma-pill-grey-bg)',
            greyText: 'var(--tma-pill-grey-text)',
            purpleBg: 'var(--tma-pill-purple-bg)',
            purpleText: 'var(--tma-pill-purple-text)',
            redBg: 'var(--tma-pill-red-bg)',
            redText: 'var(--tma-pill-red-text)',
          },
        },
      },
      borderRadius: {
        card: '20px',
        input: '12px',
      },
      zIndex: {
        header: '40',
        popover: '50',
        drawer: '60',
        modal: '70',
        toast: '80',
        tooltip: '90',
      },
      boxShadow: {
        card: 'var(--tma-shadow-card)',
        glow: '0 0 24px rgba(168, 85, 247, 0.45)',
        glowStrong: '0 0 32px rgba(168, 85, 247, 0.65)',
        glowSm: '0 0 14px rgba(139, 92, 246, 0.35)',
      },
    },
  },
  plugins: [],
};
