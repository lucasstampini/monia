import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownLeft, ArrowUpRight, CheckCircle2 } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { IconTile } from '../components/Card'
import { Toast } from '../components/Toast'
import type { Category, ReviewGroup } from '@shared/types'
import { Select } from '../components/controls'
import { EmptyState } from '../components/EmptyState'
import { SegmentedControl } from '../components/SegmentedControl'
import { Toolbar } from '../components/Toolbar'
import { formatDate, formatMoney } from '../lib/format'
import { spring } from '../lib/motion'
import { errorMessage, useAsync } from '../lib/useAsync'

type Direction = 'out' | 'in' | 'all'

const matchesDirection = (group: ReviewGroup, direction: Direction) =>
  direction === 'all' || (direction === 'out' ? group.totalCents < 0 : group.totalCents > 0)

/**
 * Fila de revisão: o que nem regra, nem Pluggy, nem IA souberam categorizar.
 * Escolher a categoria de um grupo cria uma regra, então essa descrição nunca mais volta para cá.
 */
export function Review({
  categories,
  dataVersion,
  onDataChanged
}: {
  categories: Category[]
  dataVersion: number
  onDataChanged: () => void
}) {
  const groups = useAsync(() => window.api.listReviewGroups(), [dataVersion])
  const [chosenDirection, setDirection] = useState<Direction | null>(null)
  const [done, setDone] = useState<Set<string>>(new Set())
  const [notice, setNotice] = useState<string | null>(null)

  const pending = useMemo(
    () => (groups.data ?? []).filter((g) => !done.has(g.descriptionNorm)),
    [groups.data, done]
  )
  const outCount = pending.filter((g) => matchesDirection(g, 'out')).length
  const inCount = pending.filter((g) => matchesDirection(g, 'in')).length
  // Sem escolha do usuário, abre em Saídas; se só sobrou entrada pendente, abre em Entradas.
  const direction = chosenDirection ?? (outCount === 0 && inCount > 0 ? 'in' : 'out')
  const directions = [
    { value: 'out' as const, label: `Saídas ${outCount}` },
    { value: 'in' as const, label: `Entradas ${inCount}` },
    { value: 'all' as const, label: 'Todas' }
  ]

  const visible = useMemo(() => pending.filter((g) => matchesDirection(g, direction)), [pending, direction])
  const pendingTotal = visible.reduce((sum, g) => sum + g.totalCents, 0)

  const clearNotice = useCallback(() => setNotice(null), [])

  async function choose(group: ReviewGroup, categoryId: number) {
    try {
      const { affected } = await window.api.categorizeGroup(group.descriptionNorm, categoryId)
      // Some da lista na hora; a recarga completa vem com o onDataChanged.
      setDone((previous) => new Set(previous).add(group.descriptionNorm))
      const name = categories.find((c) => c.id === categoryId)?.name
      setNotice(`${group.sampleDescription} → ${name} (${affected} transaç${affected === 1 ? 'ão' : 'ões'}, regra criada)`)
      onDataChanged()
    } catch (error) {
      setNotice(errorMessage(error))
    }
  }

  return (
    <>
      <Toolbar
        eyebrow={groups.data ? `${visible.length} descrições sem categoria · ${formatMoney(pendingTotal)}` : undefined}
        title="Revisar"
      >
        <SegmentedControl ariaLabel="Tipo" options={directions} value={direction} onChange={setDirection} />
      </Toolbar>

      <div className="flex-1 overflow-y-auto bg-grouped-bg px-8 pb-10 pt-2">
        <div className="max-w-[880px]">
          {groups.error && <p className="mb-4 text-expense">{groups.error}</p>}
          {groups.data && visible.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Tudo categorizado"
              message="Nada pendente aqui. Novas descrições aparecem depois de cada sincronização."
            />
          ) : (
            <>
              <p className="mb-4 px-1 text-sm leading-5 text-label-secondary">
                Ordenado pelo valor total. Ao escolher, todas as transações com essa descrição recebem a categoria e o
                app cria uma regra para as próximas. Pix para pessoas cai aqui de propósito: só você sabe o que foi.
              </p>
              <ul className="space-y-2.5">
                <AnimatePresence initial={false}>
                  {visible.map((group) => (
                    <motion.li
                      key={group.descriptionNorm}
                      layout
                      exit={{ opacity: 0, height: 0 }}
                      transition={spring}
                      className="flex items-center gap-4 overflow-hidden rounded-[22px] bg-control-bg py-3 pl-3 pr-4 shadow-card"
                    >
                      <IconTile
                        icon={group.totalCents > 0 ? ArrowDownLeft : ArrowUpRight}
                        tone={group.totalCents > 0 ? 'income' : 'neutral'}
                        size={44}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold" title={group.sampleDescription}>
                          {group.sampleDescription}
                        </div>
                        <div className="truncate text-sm text-label-secondary">
                          {group.count} transaç{group.count === 1 ? 'ão' : 'ões'} · última {formatDate(group.lastDate)} ·{' '}
                          {group.accountNames}
                        </div>
                      </div>
                      <span className={`tabular shrink-0 font-bold ${group.totalCents > 0 ? 'text-income' : ''}`}>
                        {formatMoney(group.totalCents)}
                      </span>
                      <Select
                        aria-label={`Categoria para ${group.sampleDescription}`}
                        className="w-52 shrink-0"
                        value=""
                        onChange={(event) => void choose(group, Number(event.target.value))}
                      >
                        <option value="" disabled>
                          Escolher categoria…
                        </option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </>
          )}
        </div>
      </div>

      <Toast message={notice} onClose={clearNotice} />
    </>
  )
}
