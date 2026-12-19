import { useId } from 'react'

/** Forma de "squircle" (superelipse), como os ícones da Apple, numa grade de 96. */
const SQUIRCLE = 'M96.00,48.00 L95.96,64.12 L95.84,69.26 L95.63,72.97 L95.34,75.95 L94.96,78.48 L94.50,80.69 L93.96,82.64 L93.32,84.38 L92.58,85.94 L91.76,87.36 L90.82,88.63 L89.79,89.79 L88.63,90.82 L87.36,91.76 L85.94,92.58 L84.38,93.32 L82.64,93.96 L80.69,94.50 L78.48,94.96 L75.95,95.34 L72.97,95.63 L69.26,95.84 L64.12,95.96 L48.00,96.00 L31.88,95.96 L26.74,95.84 L23.03,95.63 L20.05,95.34 L17.52,94.96 L15.31,94.50 L13.36,93.96 L11.62,93.32 L10.06,92.58 L8.64,91.76 L7.37,90.82 L6.21,89.79 L5.18,88.63 L4.24,87.36 L3.42,85.94 L2.68,84.38 L2.04,82.64 L1.50,80.69 L1.04,78.48 L0.66,75.95 L0.37,72.97 L0.16,69.26 L0.04,64.12 L0.00,48.00 L0.04,31.88 L0.16,26.74 L0.37,23.03 L0.66,20.05 L1.04,17.52 L1.50,15.31 L2.04,13.36 L2.68,11.62 L3.42,10.06 L4.24,8.64 L5.18,7.37 L6.21,6.21 L7.37,5.18 L8.64,4.24 L10.06,3.42 L11.62,2.68 L13.36,2.04 L15.31,1.50 L17.52,1.04 L20.05,0.66 L23.03,0.37 L26.74,0.16 L31.88,0.04 L48.00,0.00 L64.12,0.04 L69.26,0.16 L72.97,0.37 L75.95,0.66 L78.48,1.04 L80.69,1.50 L82.64,2.04 L84.38,2.68 L85.94,3.42 L87.36,4.24 L88.63,5.18 L89.79,6.21 L90.82,7.37 L91.76,8.64 L92.58,10.06 L93.32,11.62 L93.96,13.36 L94.50,15.31 L94.96,17.52 L95.34,20.05 L95.63,23.03 L95.84,26.74 L95.96,31.88Z'

/**
 * Identidade monia: ":" + cursor sob vidro fosco.
 * Os dois pontos verdes ficam atrás de uma placa de vidro (o campo onde a IA responde),
 * que embaça o ponto de baixo e leva o cursor. Mesmo desenho de `resources/icon.svg`.
 * As cores vêm dos tokens `--mark-*`, então o símbolo acompanha o claro e o escuro.
 */
export function MoniaMark({ size = 24 }: { size?: number }) {
  // Ids de gradiente e filtro precisam ser únicos por instância e válidos dentro de url(#...).
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const ref = (name: string) => `url(#${name}-${id})`
  const dots = (
    <>
      <circle cx="30" cy="31" r="10" fill="var(--mark-dot-1)" />
      <circle cx="30" cy="59" r="10" fill="var(--mark-dot-2)" />
    </>
  )
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" role="img" aria-label="monia" className="shrink-0 drop-shadow-[0_1px_2px_rgba(22,22,74,0.16)]">
      <defs>
        <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--mark-bg-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--mark-bg-bottom)' }} />
        </linearGradient>
        <clipPath id={`shape-${id}`}>
          <path d={SQUIRCLE} />
        </clipPath>
        <clipPath id={`pane-${id}`}>
          <rect x="35" y="47" width="47" height="31" rx="12" />
        </clipPath>
        <filter id={`frost-${id}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <filter id={`lift-${id}`} x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" style={{ floodColor: 'var(--mark-shadow)' }} />
        </filter>
        <linearGradient id={`rim-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" style={{ stopOpacity: 'var(--mark-rim-1)' }} />
          <stop offset="0.5" stopColor="#fff" style={{ stopOpacity: 'var(--mark-rim-2)' }} />
          <stop offset="1" stopColor="#fff" style={{ stopOpacity: 'var(--mark-rim-3)' }} />
        </linearGradient>
        <linearGradient id={`glass-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" style={{ stopOpacity: 'var(--mark-glass-top)' }} />
          <stop offset="1" stopColor="#fff" style={{ stopOpacity: 'var(--mark-glass-bottom)' }} />
        </linearGradient>
      </defs>
      <g clipPath={ref('shape')}>
        <path d={SQUIRCLE} fill={ref('bg')} />
        {dots}
        <rect x="35" y="47" width="47" height="31" rx="12" fill="var(--mark-bg-bottom)" filter={ref('lift')} />
        <g clipPath={ref('pane')}>
          <path d={SQUIRCLE} fill={ref('bg')} />
          <g filter={ref('frost')}>{dots}</g>
          <rect x="35" y="47" width="47" height="31" rx="12" fill={ref('glass')} />
        </g>
        <rect x="35.6" y="47.6" width="45.8" height="29.8" rx="11.4" fill="none" stroke={ref('rim')} strokeWidth="1.1" />
        <rect x="52" y="59" width="20" height="7" rx="3.5" fill="var(--mark-cursor)" />
      </g>
    </svg>
  )
}

/** Nome sempre em minúsculas, com o cursor verde piscando (parado se o sistema pede menos movimento). */
export function MoniaWordmark({ size = 17 }: { size?: number }) {
  return (
    <span className="inline-flex items-baseline" style={{ gap: size * 0.08 }}>
      <span className="font-bold leading-none" style={{ fontSize: size, letterSpacing: '-0.045em' }}>
        monia
      </span>
      <span
        aria-hidden
        className="monia-cursor inline-block rounded-full bg-brand-mint"
        style={{ width: size * 0.36, height: Math.max(2, size * 0.11) }}
      />
    </span>
  )
}
