import type { ReactNode } from 'react'

// Lista agrupada (Ajustes): cartões brancos de raio 24 com linhas separadas por 1px.

export function GroupedSection({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-8">
      {title && <h3 className="mb-2.5 px-1 text-[15px] font-bold tracking-[-0.01em]">{title}</h3>}
      <div className="divide-y divide-[var(--separator)] overflow-hidden rounded-panel bg-control-bg shadow-card">
        {children}
      </div>
      {footer && <p className="mt-2.5 px-1 text-sm leading-5 text-label-secondary">{footer}</p>}
    </section>
  )
}

export function GroupedRow({ label, detail, children }: { label: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3">
      <div className="min-w-0">
        <div className="truncate font-semibold">{label}</div>
        {detail && <div className="truncate text-sm text-label-secondary">{detail}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}
