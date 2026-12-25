import { RefreshCw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import type { FinancialAdvice } from '@shared/types'
import { formatMonthLong } from '../lib/format'
import { errorMessage, useAsync } from '../lib/useAsync'
import { AiFooter, AiLoading, InsightCard, useAiProgress } from './AiAdvice'
import { Chip, Panel } from './Card'
import { Button } from './controls'

/**
 * Panorama do mês: o app calcula os números (sobra, categorias que cresceram,
 * assinaturas, parcelas, reserva) e a IA transforma em dicas com próximo passo.
 */
export function FinancialAdvicePanel({ dataVersion }: { dataVersion: number }) {
  const stored = useAsync(() => window.api.getFinancialAdvice(), [dataVersion])
  const [advice, setAdvice] = useState<FinancialAdvice | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { step, seconds } = useAiProgress('financial', loading)
  const current = advice ?? stored.data ?? null

  async function generate() {
    setLoading(true)
    setError(null)
    try {
      setAdvice(await window.api.generateFinancialAdvice())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const totalImpact = current?.insights.reduce((sum, i) => sum + (i.monthlyImpactCents ?? 0), 0) ?? 0

  return (
    <Panel
      title={
        <span className="inline-flex items-center gap-2">
          Panorama do mês
          <Chip tone="info" icon={Sparkles}>
            Análise de IA
          </Chip>
        </span>
      }
      subtitle={current ? `Referência: ${formatMonthLong(current.referenceMonth)}` : undefined}
      aside={
        <Button size="small" onClick={() => void generate()} disabled={loading}>
          <RefreshCw size={15} strokeWidth={1.8} aria-hidden className={loading ? 'animate-spin' : ''} />{' '}
          {current ? 'Atualizar' : 'Gerar'}
        </Button>
      }
    >
      {error && <p className="mb-3 text-sm text-expense">{error}</p>}
      {loading && <AiLoading step={step} seconds={seconds} fallback="Analisando seus gastos" />}
      {!loading && !current && !error && (
        <p className="text-sm text-label-secondary">
          Clique em Gerar: o app calcula sobra, categorias que cresceram, assinaturas, parcelas e reserva, e a IA
          transforma isso em dicas com um próximo passo. Só números agregados vão para a IA.
        </p>
      )}
      {!loading && current && (
        <>
          <p className="mb-4 text-[15px] font-semibold leading-6">{current.headline}</p>
          <ul className="grid gap-3 lg:grid-cols-2">
            {current.insights.map((insight, index) => (
              <InsightCard key={index} {...insight} />
            ))}
          </ul>
          <AiFooter
            provider={current.provider}
            model={current.model}
            generatedAt={current.generatedAt}
            durationMs={current.durationMs}
            extra={
              [
                totalImpact > 0 ? 'valores por mês são estimativas a partir dos seus números' : null,
                current.discarded > 0
                  ? `${current.discarded} ${current.discarded === 1 ? 'dica descartada' : 'dicas descartadas'} por citar números que não batiam`
                  : null
              ]
                .filter(Boolean)
                .join(' · ') || undefined
            }
          />
        </>
      )}
    </Panel>
  )
}
