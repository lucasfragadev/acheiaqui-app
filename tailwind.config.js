/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      plugins: [
        function ({ addUtilities }) {
          addUtilities({
            '.scrollbar-hide': {
              '-ms-overflow-style': 'none',
              'scrollbar-width': 'none',
            },
            '.scrollbar-hide::-webkit-scrollbar': {
              display: 'none',
            },
          });
        },
      ],
      // ─── ACHEIAQUI PREMIUM COLOR PALETTE ───────────────────────────────
      colors: {
        // Trust blues (main background)
        brand: {
          shadow:  '#011C40', // deep navy — corners/shadows
          base:    '#01377C', // cobalt blue — main background
          light:   '#0246A0', // variation for hover/intermediate gradient
        },
        // Premium golds (logo, highlights, CTA buttons)
        gold: {
          base:      '#D9C281', // rich old gold — base color of the gold elements
          highlight: '#EFE1B8', // champagne/light — reflection and shine
          deep:      '#B8A060', // darker gold — golden shadows
        },
        // Text
        content: {
          primary:  '#F8F8F2', // clean cream — titles and the "AcheiAqui" name
          subtitle: '#E9DDC3', // cream gold — slogans and subtexts
          muted:    '#A89B7A', // grayish gold — supporting text
        },
        // Functional states (keeping the semantics but with the AcheiAqui palette)
        status: {
          open:    '#4ADE80', // green — "Aberto Agora" (open now)
          closed:  '#F87171', // red — "Fechado" (closed)
          premium: '#EFE1B8', // light gold — premium badge
        },
      },

      // ─── TYPOGRAPHY ──────────────────────────────────────────────────────
      fontFamily: {
        sans: ['Montserrat', 'sans-serif'],   // project default
        display: ['Montserrat', 'sans-serif'], // titles/hero
      },
      fontWeight: {
        // Weights used in the brand identity:
        // 400 (regular) — subtexts, slogan
        // 500 (medium)  — "AcheiAqui" name, buttons
        // 600 (semibold) — section headings
        // 700 (bold)    — highlights, CTAs
      },

      // ─── READY-MADE GRADIENTS ───────────────────────────────────────────────
      backgroundImage: {
        // Main background — goes from #01377C (center) to #011C40 (edges)
        'brand-gradient':        'radial-gradient(ellipse at 60% 40%, #01377C 0%, #011C40 100%)',
        'brand-gradient-linear': 'linear-gradient(135deg, #01377C 0%, #011C40 100%)',
        // Gold gradient for buttons and badges
        'gold-gradient':         'linear-gradient(135deg, #D9C281 0%, #EFE1B8 50%, #D9C281 100%)',
        'gold-gradient-subtle':  'linear-gradient(135deg, #B8A060 0%, #D9C281 100%)',
        // Hero section overlay
        'hero-overlay':          'linear-gradient(to bottom, rgba(1,28,64,0) 0%, rgba(1,28,64,0.8) 100%)',
      },

      // ─── SHADOWS WITH A GOLDEN TOUCH ────────────────────────────────────────
      boxShadow: {
        'gold-sm':  '0 1px 4px 0 rgba(217,194,129,0.15)',
        'gold':     '0 4px 16px 0 rgba(217,194,129,0.25)',
        'gold-lg':  '0 8px 32px 0 rgba(217,194,129,0.35)',
        'gold-glow':'0 0 24px 4px rgba(239,225,184,0.20)',
        'brand':    '0 4px 16px 0 rgba(1,55,124,0.40)',
        'brand-lg': '0 8px 32px 0 rgba(1,28,64,0.60)',
      },

      // ─── BORDERS ───────────────────────────────────────────────────────────
      borderColor: {
        'gold-subtle': 'rgba(217,194,129,0.30)',
        'gold-strong': 'rgba(217,194,129,0.60)',
      },

      // ─── ANIMATIONS ────────────────────────────────────────────────────────
      keyframes: {
        'shimmer-gold': {
          '0%':   { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition:  '200% center' },
        },
        'pulse-gold': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(239,225,184,0.4)' },
          '50%':       { boxShadow: '0 0 0 8px rgba(239,225,184,0)' },
        },
        'fade-up': {
          '0%':   { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'shimmer-gold': 'shimmer-gold 2.5s linear infinite',
        'pulse-gold':   'pulse-gold 2s ease-in-out infinite',
        'fade-up':      'fade-up 0.5s ease-out both',
      },
    },
  },
};