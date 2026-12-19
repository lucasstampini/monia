import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({
  icon: Icon,
  visual,
  title,
  message,
  action
}: {
  icon?: LucideIcon
  /** Alternativa ao ícone (ex.: o símbolo da marca na tela de boas-vindas). */
  visual?: ReactNode
  title: string
  message: string
  action?: ReactNode
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
      {visual ??
        (Icon && (
          <span className="mb-3 inline-flex size-16 items-center justify-center rounded-[22px] bg-control-bg text-label-secondary shadow-card">
            <Icon size={28} strokeWidth={1.6} aria-hidden />
          </span>
        ))}
      <h2 className="text-[22px] font-bold tracking-[-0.035em]">{title}</h2>
      <p className="max-w-sm text-label-secondary">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
