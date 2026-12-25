import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { AiProgress, InsightPriority } from '@shared/types'
import { formatDateTime, formatMoney } from '../lib/format'
import { Chip, type Tone } from './Card'

// Peças comuns dos painéis de IA (panorama do mês e investimentos):
// progresso da análise, cartão de dica e rodapé com modelo e tempo.

const PRIORITY_TONE: Record<InsightPriority, Tone> = {
  alta: 'expense',
  media: 'warning',
  baixa: 'neutral'
}

const PRIORITY_LABEL: Record<InsightPriority, string> = { alta: 'alta', media: 'média', baixa: 'baixa' }

/** Etapa atual e segundos passados enquanto a IA trabalha (zera quando `active` desliga). */
export function useAiProgress(task: AiProgress['task'], active: boolean): { step: string | null; seconds: number } {
  const [step, setStep] = useState<string | null>(null)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => window.api.onAiProgress((progress) => progress.task === task && setStep(progress.step)), [task])

  useEffect(() => {
    if (!active) {
      setStep(null)
      setSeconds(0)
      return
    }
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [active])

  return { step, seconds }
}

export function AiLoading({ step, seconds, fallback }: { step: string | null; seconds: number; fallback: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-tile bg-grouped-bg px-4 py-3">
      <Sparkles size={16} strokeWidth={1.8} aria-hidden className="animate-pulse text-label-secondary" />
      <span className="text-sm text-label-secondary">{step ?? fallback}…</span>
      <span className="tabular ml-auto text-xs text-label-tertiary">{seconds} s</span>
    </div>
  )
}

export function InsightCard({
  priority,
  title,
  detail,
  action,
  monthlyImpactCents
}: {
  priority: InsightPriority
  title: string
  detail: string
  action?: string | undefined
  monthlyImpactCents?: number | null | undefined
}) {
  return (
    <li className="flex flex-col gap-2 rounded-[20px] bg-grouped-bg p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={PRIORITY_TONE[priority] ?? 'neutral'}>prioridade {PRIORITY_LABEL[priority] ?? priority}</Chip>
        {monthlyImpactCents ? (
          <Chip tone="income">
            <span className="tabular">{formatMoney(monthlyImpactCents)}/mês</span>
          </Chip>
        ) : null}
      </div>
      <div className="font-bold">{title}</div>
      <p className="text-sm leading-5 text-label-secondary">{detail}</p>
      {action && (
        <p className="text-sm font-semibold leading-5">
          <span className="text-label-tertiary">Próximo passo: </span>
          {action}
        </p>
      )}
    </li>
  )
}

export function AiFooter({
  provider,
  model,
  generatedAt,
  durationMs,
  extra
}: {
  provider: string
  model: string
  generatedAt: string
  durationMs?: number | undefined
  extra?: string | undefined
}) {
  const parts = [
    `Gerado por ${provider} (${model}) em ${formatDateTime(generatedAt)}`,
    durationMs ? `levou ${Math.max(1, Math.round(durationMs / 1000))} s` : null,
    extra ?? null
  ].filter(Boolean)
  return <p className="mt-3 text-xs text-label-tertiary">{parts.join(' · ')}</p>
}
