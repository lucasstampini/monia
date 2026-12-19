import type { ReactNode } from 'react'

/**
 * Toolbar unificada: é a área de arrasto da janela.
 * Controles dentro dela usam `no-drag` (já embutido nos componentes de controle).
 * No Windows, reserva espaço à direita para os botões nativos da janela.
 * O `z-20` mantém popovers da toolbar acima dos cabeçalhos sticky do conteúdo:
 * o `backdrop-blur` cria um stacking context, e sem z-index ele fica por baixo deles.
 * Visual da família Corrido: legenda 12/600 em cima (contexto) e título 22/700 embaixo.
 */
export function Toolbar({
  title,
  subtitle,
  eyebrow,
  children
}: {
  title: string
  subtitle?: string
  /** Contexto curto acima do título (ex.: o mês em foco). */
  eyebrow?: string
  children?: ReactNode
}) {
  return (
    <header className="drag relative z-20 flex h-[68px] shrink-0 items-center gap-3 bg-[var(--toolbar-background)] pl-8 pr-4 backdrop-blur-xl [html[data-platform=win32]_&]:pr-[150px]">
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="truncate text-xs font-semibold text-label-secondary">{eyebrow}</p>}
        <h1 className="truncate text-[26px] font-bold leading-8 tracking-[-0.035em]">{title}</h1>
        {subtitle && <p className="truncate text-xs font-medium text-label-secondary">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </header>
  )
}
