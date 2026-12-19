import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { SyncResult } from '@shared/types'
import { Button } from '../components/controls'
import { Sheet } from '../components/Sheet'

export type SyncState =
  | { status: 'idle' }
  | { status: 'running'; step: string; startedAt: number; automatic?: boolean }
  | { status: 'done'; result: SyncResult; automatic?: boolean }
  | { status: 'failed'; message: string }

/** Tempo decorrido (m:ss), para saber se o sync está andando ou parado. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  return (
    <span className="tabular shrink-0 text-sm">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-tile bg-grouped-bg px-4 py-3">
      <div className="metric text-[28px]">{value}</div>
      <div className="mt-1 text-xs font-semibold text-label-secondary">{label}</div>
    </div>
  )
}

export function SyncSheet({
  open,
  state,
  onClose,
  onStart,
  onOpenSettings
}: {
  open: boolean
  state: SyncState
  onClose: () => void
  onStart: () => void
  onOpenSettings: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Sincronizar com Open Finance">
      {state.status === 'idle' && (
        <>
          <p className="mb-5 leading-6 text-label-secondary">
            Busca contas, faturas e transações das conexões do Meu Pluggy. Rodar de novo não duplica nada.
          </p>
          <div className="flex justify-end gap-2 border-t border-[var(--separator)] pt-4">
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="primary" onClick={onStart} autoFocus>
              Sincronizar
            </Button>
          </div>
        </>
      )}

      {state.status === 'running' && (
        <>
          {state.automatic && (
            <p className="mb-3 text-sm text-label-secondary">
              Sincronizando automaticamente ao abrir a monia. Você pode continuar usando o app enquanto isso.
            </p>
          )}
          <div className="mb-4 flex items-center gap-3 rounded-tile bg-grouped-bg px-4 py-3" role="status" aria-live="polite">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent-ink">
              <Loader2 size={18} className="animate-spin" aria-hidden />
            </span>
            <motion.span key={state.step} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 font-semibold">
              {state.step}
            </motion.span>
            <Elapsed since={state.startedAt} />
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--separator)] pt-4">
            <Button variant="plain" onClick={() => void window.api.revealLogs()}>
              Mostrar log
            </Button>
            <Button onClick={onClose}>Continuar em segundo plano</Button>
          </div>
        </>
      )}

      {state.status === 'done' && (
        <>
          <div className="mb-4 flex items-center gap-2">
            <CheckCircle2 size={18} className="text-income" aria-hidden />
            <span className="font-semibold">Sincronização concluída.</span>
            {state.automatic && state.result.errors.length === 0 && (
              <span className="text-sm text-label-secondary">Fecha sozinho em instantes.</span>
            )}
          </div>
          <div className="mb-4 grid grid-cols-3 gap-2.5">
            <Stat label="Novas" value={state.result.inserted} />
            <Stat label="Atualizadas" value={state.result.updated} />
            <Stat label="Contas" value={state.result.accounts} />
            <Stat label="Por regra" value={state.result.categorizedByRule} />
            <Stat label="Por IA" value={state.result.categorizedByAi} />
            <Stat label="Recebidas" value={state.result.received} />
          </div>
          {state.result.errors.length > 0 && (
            <details className="mb-4 rounded-tile bg-warning-tint px-4 py-3 text-sm text-warning-ink">
              <summary className="cursor-default font-semibold">
                {state.result.errors.length} aviso(s): linhas com problema foram ignoradas
              </summary>
              <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-4">
                {state.result.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </details>
          )}
          <div className="flex justify-end gap-2 border-t border-[var(--separator)] pt-4">
            <Button variant="plain" onClick={() => void window.api.revealLogs()}>
              Mostrar log
            </Button>
            <Button variant="primary" onClick={onClose} autoFocus>
              OK
            </Button>
          </div>
        </>
      )}

      {state.status === 'failed' && (
        <>
          <div className="mb-4 flex items-start gap-3 rounded-tile bg-expense-tint px-4 py-3 text-expense-ink">
            <AlertTriangle size={18} className="mt-px shrink-0" aria-hidden />
            <span className="font-medium">{state.message}</span>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--separator)] pt-4">
            <Button variant="plain" onClick={() => void window.api.revealLogs()}>
              Mostrar log
            </Button>
            <Button onClick={onOpenSettings}>Abrir Configurações</Button>
            <Button variant="primary" onClick={onStart}>
              Tentar de novo
            </Button>
          </div>
        </>
      )}
    </Sheet>
  )
}
