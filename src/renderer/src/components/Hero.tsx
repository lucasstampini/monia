import type { ReactNode } from 'react'

/**
 * Cartão de destaque limpo, de raio 32 (boas-vindas). O valor principal de cada tela
 * usa a `Aura` (gradiente granulado) em vez deste.
 */
export function Hero({ className = '', children }: { className?: string; children: ReactNode }) {
  return <section className={`rounded-hero bg-control-bg shadow-card ${className}`}>{children}</section>
}
