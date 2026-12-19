/** Cores vêm dos tokens CSS (src/renderer/styles/tokens.css), nunca hex soltos. */
module.exports = {
  content: ['./src/renderer/index.html', './src/renderer/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        accent: 'var(--accent)',
        'accent-tint': 'var(--accent-tint)',
        'accent-ink': 'var(--accent-ink)',
        'row-selected': 'var(--row-selected)',
        'nav-selected': 'var(--nav-selected)',
        'on-nav-selected': 'var(--on-nav-selected)',
        primary: 'var(--primary)',
        'on-primary': 'var(--on-primary)',
        'brand-ink': 'var(--brand-ink)',
        'brand-mint': 'var(--brand-mint)',
        'brand-green': 'var(--brand-green)',
        'brand-graphite': 'var(--brand-graphite)',
        label: 'var(--label)',
        'label-secondary': 'var(--secondary-label)',
        'label-tertiary': 'var(--tertiary-label)',
        separator: 'var(--separator)',
        'control-bg': 'var(--control-background)',
        'content-bg': 'var(--content-background)',
        'grouped-bg': 'var(--grouped-background)',
        'window-bg': 'var(--window-background)',
        'field-bg': 'var(--field-background)',
        'fill-quaternary': 'var(--quaternary-fill)',
        'fill-tertiary': 'var(--tertiary-fill)',
        'row-alt': 'var(--alternating-row)',
        expense: 'var(--system-red)',
        income: 'var(--system-green)',
        'income-tint': 'var(--income-tint)',
        'expense-tint': 'var(--expense-tint)',
        'expense-ink': 'var(--expense-ink)',
        'warning-tint': 'var(--warning-tint)',
        'warning-ink': 'var(--warning-ink)',
        'info-tint': 'var(--info-tint)',
        'info-ink': 'var(--info-ink)'
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)']
      },
      fontSize: {
        base: ['14px', '20px'],
        sm: ['13px', '18px'],
        xs: ['12px', '16px']
      },
      // Sombras pelos tokens. (`shadow-[var(--x)]` não serve: o Tailwind lê var() como cor de sombra.)
      boxShadow: {
        control: 'var(--shadow-control)',
        panel: 'var(--shadow-panel)',
        card: 'var(--shadow-card)',
        field: 'var(--shadow-field)',
        nav: 'var(--shadow-nav)'
      },
      borderRadius: {
        // Família Corrido: cantos generosos. Controles 12, cartões 24, destaques 32.
        control: '12px',
        tile: '16px',
        panel: '24px',
        hero: '32px'
      }
    }
  },
  plugins: []
}
