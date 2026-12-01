/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        // Wide but short screens, like a TV browser at 960x540.
        short: { raw: '(orientation: landscape) and (min-width: 768px) and (max-height: 620px)' },
      },
      fontFamily: {
        display: ['Fredoka', 'Nunito', 'system-ui', 'sans-serif'],
        sans: ['Nunito', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(0.6)' },
          '60%': { transform: 'scale(1.15)' },
          '100%': { transform: 'scale(1)' },
        },
        'pop-in': {
          '0%': { transform: 'scale(0.3)', opacity: '0' },
          '70%': { transform: 'scale(1.08)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'fade-up': {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'zoom-in': {
          '0%': { transform: 'scale(0.85)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'zoom-out': {
          '0%': { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(1.4)', opacity: '0' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-8px) rotate(-1deg)' },
          '40%, 80%': { transform: 'translateX(8px) rotate(1deg)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'line-flash': {
          '0%': { boxShadow: 'inset 0 0 0 99px rgba(255,255,255,0.85)' },
          '100%': { boxShadow: 'inset 0 0 0 99px rgba(255,255,255,0)' },
        },
        'confetti-fall': {
          '0%': { transform: 'translate3d(0,-10vh,0) rotate(0deg)', opacity: '1' },
          '100%': { transform: 'translate3d(var(--drift),110vh,0) rotate(var(--spin))', opacity: '1' },
        },
        'count-pop': {
          '0%': { transform: 'scale(2.5)', opacity: '0' },
          '30%': { transform: 'scale(1)', opacity: '1' },
          '80%': { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(0.6)', opacity: '0' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(24px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        'bg-pan': {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '64px 64px' },
        },
      },
      animation: {
        pop: 'pop 0.22s ease-out',
        'pop-in': 'pop-in 0.45s cubic-bezier(.2,.9,.3,1.3) both',
        'fade-up': 'fade-up 0.45s ease-out both',
        // Page transitions must not leave a transform behind, or fixed overlays break.
        'page-in': 'fade-up 0.35s ease-out backwards',
        'zoom-in': 'zoom-in 0.4s ease-out both',
        'zoom-out': 'zoom-out 1.2s ease-in both',
        shake: 'shake 0.45s ease-in-out',
        wiggle: 'wiggle 0.6s ease-in-out infinite',
        float: 'float 3s ease-in-out infinite',
        'line-flash': 'line-flash 0.6s ease-out',
        'count-pop': 'count-pop 1s ease-out both',
        'slide-in-right': 'slide-in-right 0.4s ease-out both',
        'bg-pan': 'bg-pan 6s linear infinite',
      },
    },
  },
  plugins: [],
}
