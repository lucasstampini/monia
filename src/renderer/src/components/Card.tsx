import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

// Blocos de tela da família Corrido: cartões brancos de raio 24 sobre o fundo claro,
// título 17/700 com um complemento à direita, ícone em "azulejo" tingido e chips em pílula.

export function Panel({
  title,
  subtitle,
  aside,
  children,
  className = ''
}: {
  title: ReactNode
  subtitle?: ReactNode
  /** Complemento à direita do título (um número, um link, um controle). */
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-panel bg-control-bg p-6 shadow-card ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold leading-6 tracking-[-0.02em]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-label-secondary">{subtitle}</p>}
        </div>
        {aside && <div className="flex shrink-0 items-center gap-2 text-sm font-semibold text-label-secondary">{aside}</div>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export type Tone = 'neutral' | 'income' | 'expense' | 'warning' | 'info' | 'accent'

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-field-bg text-label-secondary',
  income: 'bg-income-tint text-income',
  expense: 'bg-expense-tint text-expense-ink',
  warning: 'bg-warning-tint text-warning-ink',
  info: 'bg-info-tint text-info-ink',
  accent: 'bg-accent-tint text-accent-ink'
}

/** Ícone num quadrado tingido de 40px (como os blocos da agenda do Corrido). */
export function IconTile({ icon: Icon, tone = 'neutral', size = 40 }: { icon: LucideIcon; tone?: Tone; size?: number }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-[14px] ${TONE_CLASSES[tone]}`}
      style={{ width: size, height: size }}
    >
      <Icon size={Math.round(size * 0.48)} strokeWidth={1.8} />
    </span>
  )
}

/** Pílula com tinta suave. Texto sempre junto, a cor nunca carrega sentido sozinha. */
export function Chip({
  tone = 'neutral',
  icon: Icon,
  children,
  className = ''
}: {
  tone?: Tone
  icon?: LucideIcon
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {Icon && <Icon size={14} strokeWidth={2} aria-hidden />}
      {children}
    </span>
  )
}

/** Métrica em cartão: rótulo 13/600 em cima, número grande e leve embaixo. */
export function StatTile({
  label,
  value,
  detail,
  tone,
  icon
}: {
  label: string
  value: string
  detail?: ReactNode
  tone?: 'up' | 'down'
  icon?: LucideIcon
}) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-panel bg-control-bg p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold text-label-secondary">{label}</span>
        {icon && <IconTile icon={icon} size={32} />}
      </div>
      <div>
        <div className={`metric text-[30px] ${tone === 'up' ? 'text-income' : tone === 'down' ? 'text-expense' : ''}`}>
          {value}
        </div>
        {detail && <div className="mt-2 text-sm text-label-secondary">{detail}</div>}
      </div>
    </div>
  )
}

/** Valor em reais com os centavos menores, para métricas grandes ("R$ 4.974" + ",57"). */
export function SplitMoney({ formatted }: { formatted: string }) {
  const match = formatted.match(/^(.*?)(,\d{2})$/)
  if (!match) return <>{formatted}</>
  return (
    <>
      {match[1]}
      <span className="text-[0.45em] tracking-[-0.02em] opacity-80">{match[2]}</span>
    </>
  )
}
