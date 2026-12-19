import { useId, type CSSProperties, type ReactNode } from 'react'

/**
 * Aura: gradiente granulado da família visual do Corrido.
 * Base escura sob o texto, manchas de luz desfocadas nas bordas e grão por cima.
 * Cada tom tem uma forma ligada ao dado que mostra:
 * - money (Painel): luz verde subindo do canto, como o mês enchendo;
 * - growth (Investimentos): um "prato" de luz no centro-baixo, crescendo;
 * - calm (boas-vindas): azul e menta espalhados, sem dado ainda.
 */
export type AuraTone = 'money' | 'growth' | 'calm'

type Blob = CSSProperties

const TONES: Record<AuraTone, { base: string; blobs: Blob[] }> = {
  money: {
    base: 'var(--aura-ink)',
    blobs: [
      { width: 520, height: 520, left: -200, top: -240, borderRadius: '50%', background: 'var(--aura-deep)', filter: 'blur(70px)' },
      { width: 420, height: 380, right: -120, top: -60, borderRadius: '50%', background: 'var(--aura-blue)', filter: 'blur(80px)' },
      { width: 380, height: 300, right: 40, bottom: -170, borderRadius: '50%', background: 'var(--aura-leaf)', filter: 'blur(70px)' },
      { width: 220, height: 180, right: 140, bottom: -100, borderRadius: '50%', background: 'var(--aura-mint)', filter: 'blur(55px)' }
    ]
  },
  growth: {
    base: 'var(--aura-forest)',
    blobs: [
      { width: 520, height: 340, right: 120, bottom: -190, borderRadius: '50% 50% 45% 45%', background: 'var(--aura-leaf)', filter: 'blur(60px)' },
      { width: 260, height: 150, right: 260, bottom: -90, borderRadius: '50%', background: 'var(--aura-lime)', filter: 'blur(50px)' },
      { width: 320, height: 320, right: -140, top: -160, borderRadius: '50%', background: 'var(--aura-blue)', filter: 'blur(70px)' }
    ]
  },
  calm: {
    base: 'var(--aura-blue)',
    blobs: [
      { width: 520, height: 520, left: -220, top: -240, borderRadius: '50%', background: 'var(--aura-ink)', filter: 'blur(70px)' },
      { width: 400, height: 400, right: -80, top: 20, borderRadius: '50%', background: 'var(--aura-sky)', filter: 'blur(80px)' },
      { width: 360, height: 280, right: 60, bottom: -150, borderRadius: '50%', background: 'var(--aura-mint)', filter: 'blur(70px)' },
      { width: 260, height: 240, left: 140, bottom: -130, borderRadius: '50%', background: 'var(--aura-ice)', filter: 'blur(60px)' }
    ]
  }
}

export function Aura({
  tone,
  className = '',
  children
}: {
  tone: AuraTone
  className?: string
  children: ReactNode
}) {
  // O id do filtro precisa ser único por instância e válido dentro de url(#...).
  const grainId = `grain-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const { base, blobs } = TONES[tone]
  return (
    <div className={`relative isolate overflow-hidden text-white ${className}`} style={{ background: base }}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {blobs.map((blob, index) => (
          <div key={index} className="absolute" style={blob} />
        ))}
      </div>
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-50 mix-blend-overlay">
        <filter id={grainId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${grainId})`} />
      </svg>
      <div className="relative h-full">{children}</div>
    </div>
  )
}

/**
 * Anel do mês: enche conforme o valor e leva o ponto de luz na ponta (como o anel do Corrido).
 * `value` de 0 a 1; acima de 1 o anel fecha e o ponto fica no topo.
 */
export function AuraRing({
  value,
  size = 180,
  label,
  caption
}: {
  value: number
  size?: number
  label: string
  /** Texto curto no centro do anel (ex.: "94%"). */
  caption?: { value: string; detail: string }
}) {
  const stroke = 3
  const radius = size / 2 - 12
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(1, value))
  const angle = clamped * 2 * Math.PI - Math.PI / 2
  const center = size / 2
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={center} cy={center} r={radius} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={2} />
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke="#ffffff"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${clamped * circumference} ${circumference}`}
        transform={`rotate(-90 ${center} ${center})`}
      />
      <circle
        cx={center + radius * Math.cos(angle)}
        cy={center + radius * Math.sin(angle)}
        r={7}
        fill="var(--brand-mint)"
      />
    </svg>
      {caption && (
        <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="metric text-[34px]">{caption.value}</span>
          <span className="mt-1 text-xs font-semibold text-white/80">{caption.detail}</span>
        </div>
      )}
    </div>
  )
}
