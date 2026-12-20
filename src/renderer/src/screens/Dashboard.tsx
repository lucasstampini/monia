import { motion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, CalendarClock, ChevronRight, Repeat, Repeat2, TrendingUp, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Category, DashboardData, MonthSpending, SavingSuggestion } from '@shared/types'
import { Aura, AuraRing } from '../components/Aura'
import { Hero } from '../components/Hero'
import { MoniaMark } from '../components/Brand'
import { Chip, IconTile, Panel, SplitMoney, type Tone } from '../components/Card'
import { CategoryLabel } from '../components/CategoryLabel'
import { FinancialAdvicePanel } from '../components/FinancialAdvicePanel'
import { Button } from '../components/controls'
import { SegmentedControl } from '../components/SegmentedControl'
import { Toolbar } from '../components/Toolbar'
import { formatDate, formatMoney, formatMoneyCompact, formatMonthLong, formatMonthShort } from '../lib/format'
import { softSpring } from '../lib/motion'
import { useAsync } from '../lib/useAsync'
import { useThemeColors, type ThemeColors } from '../lib/useThemeColors'

const PERIODS = [
  { value: 3, label: '3 meses' },
  { value: 6, label: '6 meses' },
  { value: 12, label: '12 meses' }
]

/** Entrada em cascata dos blocos do Painel (desligada com prefers-reduced-motion pelo MotionConfig). */
const reveal = (index: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { ...softSpring, delay: index * 0.05 }
})

export function Dashboard({
  categories,
  dataVersion,
  hasAccounts,
  onSync,
  onOpenCategory
}: {
  categories: Category[]
  dataVersion: number
  hasAccounts: boolean
  onSync: () => void
  onOpenCategory: (month: string, categoryId: number | null) => void
}) {
  const [period, setPeriod] = useState(6)
  const dashboard = useAsync(() => window.api.getDashboard(period), [period, dataVersion])
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const colors = useThemeColors()

  const data = dashboard.data
  const currentMonth = data?.months.at(-1)
  const activeMonth = data?.months.find((m) => m.month === selectedMonth) ?? currentMonth

  useEffect(() => setSelectedMonth(null), [period])

  if (!hasAccounts) {
    return (
      <>
        <Toolbar title="Painel" />
        <div className="flex flex-1 items-center justify-center bg-grouped-bg p-8">
          <Hero className="flex w-full max-w-[560px] flex-col items-center px-10 py-12 text-center">
            <MoniaMark size={88} />
            <h2 className="mt-6 text-[34px] font-bold leading-tight tracking-[-0.04em]">Bem-vindo à monia</h2>
            <p className="mt-3 max-w-[420px] text-[15px] leading-6 text-label-secondary">
              Configure a Pluggy em Configurações e sincronize para ver gastos por categoria, por mês e a projeção da
              próxima fatura. Tudo fica só no seu computador.
            </p>
            <Button variant="primary" onClick={onSync} className="mt-7 h-11 px-6">
              Sincronizar agora
              <ChevronRight size={18} strokeWidth={2} aria-hidden />
            </Button>
            <span className="mt-4 text-xs font-semibold text-label-tertiary">money + IA, no seu computador</span>
          </Hero>
        </div>
      </>
    )
  }

  const months = data?.months ?? []
  const average = months.length ? Math.round(months.reduce((s, m) => s + m.expenseCents, 0) / months.length) : 0
  const previous = months.at(-2)
  const delta = currentMonth && previous && previous.expenseCents > 0
    ? Math.round(((currentMonth.expenseCents - previous.expenseCents) / previous.expenseCents) * 100)
    : null
  const subscriptionsTotal = data?.subscriptions.reduce((s, c) => s + c.averageCents, 0) ?? 0

  return (
    <>
      <Toolbar eyebrow="Gastos por competência (no cartão, o mês em que a fatura fecha)" title="Painel">
        <SegmentedControl ariaLabel="Período" options={PERIODS} value={period} onChange={setPeriod} />
      </Toolbar>

      <div className="flex-1 overflow-y-auto bg-grouped-bg px-8 pb-10 pt-2">
        {dashboard.error && <p className="mb-4 text-expense">{dashboard.error}</p>}
        {!data && dashboard.loading && <DashboardSkeleton />}
        {data && (
          <div className="mx-auto max-w-[1200px] space-y-5">
            <div className="grid gap-5 xl:grid-cols-[7fr_5fr]">
              <motion.div {...reveal(0)}>
                <MonthHero
                  month={currentMonth}
                  previous={previous}
                  delta={delta}
                  average={average}
                  period={period}
                  subscriptionsTotal={subscriptionsTotal}
                  subscriptionsCount={data.subscriptions.length}
                />
              </motion.div>
              <motion.div {...reveal(1)}>
                <ProjectionCard projection={data.projection} />
              </motion.div>
            </div>

            <motion.div {...reveal(2)}>
              <FinancialAdvicePanel dataVersion={dataVersion} />
            </motion.div>

            {data.suggestions.length > 0 && (
              <motion.div {...reveal(2)}>
                <SavingsPanel suggestions={data.suggestions} categories={categories} />
              </motion.div>
            )}

            <motion.div {...reveal(3)} className="grid gap-5 lg:grid-cols-[3fr_2fr]">
              <Panel title="Gasto por mês" subtitle="Clique num mês para ver as categorias">
                <MonthlyChart
                  months={months}
                  selected={activeMonth?.month ?? null}
                  onSelect={setSelectedMonth}
                  colors={colors}
                />
              </Panel>
              <Panel
                title="Por categoria"
                subtitle={activeMonth ? formatMonthLong(activeMonth.month) : undefined}
                aside={activeMonth && <span className="tabular text-label">{formatMoney(activeMonth.expenseCents)}</span>}
              >
                {activeMonth && <CategoryBreakdown month={activeMonth} categories={categories} onOpen={onOpenCategory} />}
              </Panel>
            </motion.div>

            <motion.div {...reveal(4)}>
              <Panel
                title="Cobranças recorrentes"
                subtitle="Assinaturas e contas fixas: mesmo valor todo mês, por 3 meses ou mais"
                aside={
                  data.subscriptions.length > 0 && (
                    <span className="tabular text-label">{formatMoney(subscriptionsTotal)}/mês</span>
                  )
                }
              >
                <Subscriptions data={data} />
              </Panel>
            </motion.div>
          </div>
        )}
      </div>
    </>
  )
}

/** Esqueleto com o mesmo desenho do Painel, para a troca não "pular". */
function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-5" aria-busy="true" aria-label="Carregando o Painel">
      <div className="grid gap-5 xl:grid-cols-[7fr_5fr]">
        <div className="skeleton h-[360px] rounded-hero" />
        <div className="skeleton h-[360px] rounded-panel" />
      </div>
      <div className="skeleton h-[220px] rounded-panel" />
    </div>
  )
}

/** Vidro sobre a aura: número pequeno + rótulo. */
function GlassStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0 rounded-tile border border-white/15 bg-[rgba(11,11,51,0.32)] px-4 py-3 backdrop-blur-sm">
      <div className="tabular truncate text-[17px] font-semibold tracking-[-0.02em]">{value}</div>
      <div className="truncate text-xs font-medium text-white/80">{label}</div>
    </div>
  )
}

/** Destaque do mês: aura granulada com o gasto em número grande e o anel contra a média. */
function MonthHero({
  month,
  previous,
  delta,
  average,
  period,
  subscriptionsTotal,
  subscriptionsCount
}: {
  month: MonthSpending | undefined
  previous: MonthSpending | undefined
  delta: number | null
  average: number
  period: number
  subscriptionsTotal: number
  subscriptionsCount: number
}) {
  const spent = month?.expenseCents ?? 0
  const ratio = average > 0 ? spent / average : 0
  const ratioPercent = Math.round(ratio * 100)
  const DeltaIcon = delta !== null && delta > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <Aura tone="money" className="h-full min-h-[360px] rounded-hero">
      <div className="flex h-full flex-col justify-between gap-6 p-8">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[15px] font-semibold">
            Gasto em {month ? formatMonthLong(month.month) : '—'}
          </span>
          {delta !== null && previous && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-sm font-semibold">
              <DeltaIcon size={15} strokeWidth={2.2} aria-hidden />
              {delta > 0 ? '+' : ''}
              {delta}% vs {formatMonthShort(previous.month)}
            </span>
          )}
        </div>

        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="metric whitespace-nowrap text-[80px]">
              <SplitMoney formatted={formatMoney(spent)} />
            </div>
            <p className="mt-3 text-[15px] text-white/90">
              {average > 0 ? `${ratioPercent}% da sua média de ${period} meses` : 'Ainda sem média para comparar'}
            </p>
          </div>
          <div className="relative -mb-2 -mr-2 hidden md:block">
            <AuraRing
              value={ratio}
              size={150}
              label={`${ratioPercent}% da média mensal`}
              caption={{ value: `${ratioPercent}%`, detail: 'da média' }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <GlassStat value={formatMoney(average)} label={`média mensal (${period}m)`} />
          <GlassStat value={formatMoney(month?.incomeCents ?? 0)} label="entradas no mês" />
          <GlassStat value={formatMoney(subscriptionsTotal)} label={`${subscriptionsCount} ${subscriptionsCount === 1 ? 'recorrente' : 'recorrentes'} por mês`} />
        </div>
      </div>
    </Aura>
  )
}

const PROJECTION_SERIES = [
  { key: 'postedCents', label: 'Lançado', color: 'var(--chart-series-1)' },
  { key: 'installmentsCents', label: 'Parcelas', color: 'var(--chart-series-2)' },
  { key: 'recurringCents', label: 'Recorrentes', color: 'var(--chart-series-3)' }
] as const

/** Barra empilhada com 2px de respiro entre segmentos. */
function StackedBar({ month, max, height = 8 }: { month: DashboardData['projection'][number]; max: number; height?: number }) {
  return (
    <div className="flex gap-[2px]" style={{ width: `${Math.max(4, (month.totalCents / max) * 100)}%`, height }}>
      {PROJECTION_SERIES.map((series) =>
        month[series.key] > 0 ? (
          <span
            key={series.key}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ flexGrow: month[series.key], background: series.color }}
          />
        ) : null
      )}
    </div>
  )
}

/** Próximas faturas: o mês seguinte em destaque e os outros em linhas compactas. */
function ProjectionCard({ projection }: { projection: DashboardData['projection'] }) {
  // projection[0] é o mês atual (já no destaque do mês); aqui entram a próxima fatura e as seguintes.
  const next = projection[1] ?? projection[0]
  const rest = projection.slice(2)
  const max = Math.max(...projection.map((p) => p.totalCents), 1)
  if (!next) {
    return (
      <Panel title="Próximas faturas" className="h-full">
        <p className="text-label-secondary">Sem projeção ainda.</p>
      </Panel>
    )
  }
  return (
    <section className="flex h-full flex-col rounded-panel bg-control-bg p-6 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em]">Próxima fatura</h2>
        <Chip tone="info" icon={CalendarClock}>
          {formatMonthLong(next.month)}
        </Chip>
      </div>
      <div className="metric mt-5 text-[52px]">
        <SplitMoney formatted={formatMoney(next.totalCents)} />
      </div>
      <p className="mt-2 text-sm text-label-secondary">Lançado + parcelas restantes + cobranças recorrentes</p>

      <div className="mt-5">
        <StackedBar month={{ ...next }} max={next.totalCents} height={12} />
        <dl className="mt-3 grid grid-cols-3 gap-2">
          {PROJECTION_SERIES.map((series) => (
            <div key={series.key} className="min-w-0">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-label-secondary">
                <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: series.color }} />
                {series.label}
              </dt>
              <dd className="tabular mt-0.5 truncate text-sm font-semibold">{formatMoney(next[series.key])}</dd>
            </div>
          ))}
        </dl>
      </div>

      {rest.length > 0 && (
        <div className="mt-auto pt-5">
        <table className="w-full text-left">
          <caption className="sr-only">Outros meses projetados</caption>
          <tbody>
            {rest.map((month) => (
              <tr key={month.month} className="border-t border-[var(--separator)]">
                <th scope="row" className="w-16 whitespace-nowrap py-2.5 pr-3 text-sm font-semibold text-label-secondary">
                  {formatMonthShort(month.month)}
                </th>
                <td className="w-full py-2.5">
                  <StackedBar month={month} max={max} />
                </td>
                <td className="tabular whitespace-nowrap py-2.5 pl-3 text-right text-sm font-semibold">
                  {formatMoney(month.totalCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </section>
  )
}

const SUGGESTION_ICONS: Record<SavingSuggestion['kind'], { icon: LucideIcon; tone: Tone }> = {
  habit: { icon: Repeat2, tone: 'warning' },
  growth: { icon: TrendingUp, tone: 'expense' },
  subscriptions: { icon: CalendarClock, tone: 'info' }
}

function suggestionText(s: SavingSuggestion): string {
  switch (s.kind) {
    case 'habit':
      return `${formatCount(s.perMonth)}× por mês, ${formatMoney(s.monthlyCents)}/mês em média. Usando metade das vezes, sobram ${formatMoney(s.potentialCents)}/mês.`
    case 'growth':
      return `${formatMoney(s.lastMonthCents)} no último mês, contra média de ${formatMoney(s.baselineCents)} nos 3 meses anteriores.`
    case 'subscriptions': {
      const top = [...(s.items ?? [])].sort((a, b) => b.cents - a.cents).slice(0, 3)
      return `${formatMoney(s.monthlyCents)}/mês no total. Maiores: ${top.map((i) => `${i.label} (${formatMoney(i.cents)})`).join(', ')}. Vale revisar o que você não usa.`
    }
  }
}

function formatCount(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}

/** Sugestões calculadas localmente a partir dos últimos 3 meses completos. */
function SavingsPanel({ suggestions, categories }: { suggestions: SavingSuggestion[]; categories: Category[] }) {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const total = suggestions.reduce((sum, s) => sum + s.potentialCents, 0)
  return (
    <Panel
      title="Onde dá para economizar"
      subtitle={`Seguindo as sugestões, ${formatMoney(total * 12)} por ano. Base: últimos 3 meses completos.`}
      aside={<Chip tone="income">até {formatMoney(total)}/mês</Chip>}
    >
      <ul className="grid gap-3 lg:grid-cols-3">
        {suggestions.map((s) => {
          const { icon, tone } = SUGGESTION_ICONS[s.kind]
          return (
            <li
              key={`${s.kind}-${s.label}-${s.categoryId}`}
              className="flex flex-col gap-3 rounded-[20px] bg-grouped-bg p-4"
            >
              <div className="flex items-center gap-3">
                <IconTile icon={icon} tone={tone} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{s.label}</div>
                  {s.categoryId !== null && byId.get(s.categoryId)?.name !== s.label && (
                    <div className="text-sm text-label-secondary">
                      <CategoryLabel category={byId.get(s.categoryId)} />
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <div className="tabular font-bold text-income">−{formatMoney(s.potentialCents)}</div>
                  <div className="text-xs text-label-secondary">por mês</div>
                </div>
              </div>
              <p className="text-sm leading-5 text-label-secondary">{suggestionText(s)}</p>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function MonthlyChart({
  months,
  selected,
  onSelect,
  colors
}: {
  months: MonthSpending[]
  selected: string | null
  onSelect: (month: string) => void
  colors: ThemeColors
}) {
  const chartData = months.map((m) => ({ month: m.month, label: formatMonthShort(m.month), value: m.expenseCents }))
  return (
    <div className="h-[260px]" role="img" aria-label="Gráfico de barras do gasto mensal">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke={colors.grid} strokeDasharray="3 5" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: colors.axis, fontSize: 12, fontWeight: 600 }} dy={6} />
          <YAxis
            tickFormatter={(value: number) => formatMoneyCompact(value)}
            tickLine={false}
            axisLine={false}
            width={68}
            tick={{ fill: colors.axis, fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: colors.grid, opacity: 0.6, radius: 10 } as object}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as (typeof chartData)[number] | undefined
              if (!active || !point) return null
              return (
                <div className="rounded-tile bg-control-bg px-3 py-2 text-sm shadow-panel">
                  <div className="font-semibold text-label-secondary">{formatMonthLong(point.month)}</div>
                  <div className="tabular text-[15px] font-bold">{formatMoney(point.value)}</div>
                </div>
              )
            }}
          />
          <Bar dataKey="value" radius={[10, 10, 10, 10]} onClick={(entry) => onSelect((entry as unknown as { month: string }).month)} cursor="pointer">
            {chartData.map((point) => (
              <Cell key={point.month} fill={point.month === selected ? colors.primary : colors.primaryMuted} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Barras horizontais rotuladas: o nome identifica a categoria, não a cor. */
function CategoryBreakdown({
  month,
  categories,
  onOpen
}: {
  month: MonthSpending
  categories: Category[]
  onOpen: (month: string, categoryId: number | null) => void
}) {
  const byId = useMemo(() => new Map(categories.map((c) => [String(c.id), c])), [categories])
  const entries = Object.entries(month.byCategory)
    .map(([id, cents]) => ({ id, cents, category: byId.get(id) }))
    .sort((a, b) => b.cents - a.cents)
  const max = entries[0]?.cents ?? 0

  if (entries.length === 0) return <p className="text-label-secondary">Sem gastos neste mês.</p>

  return (
    <ul className="-mx-3 space-y-0.5">
      {entries.map((entry) => (
        <li key={entry.id}>
          {/* A chave "none" agrupa os gastos sem categoria. */}
          <button
            type="button"
            onClick={() => onOpen(month.month, entry.id === 'none' ? null : Number(entry.id))}
            aria-label={`Ver gastos de ${entry.category?.name ?? 'Sem categoria'} em ${formatMonthLong(month.month)}`}
            className="press group block w-full rounded-control px-3 py-2 text-left hover:bg-fill-quaternary"
          >
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                <CategoryLabel category={entry.category} />
              </span>
              <span className="tabular shrink-0 font-semibold">
                {formatMoney(entry.cents)}
                <span className="ml-2 inline-block w-9 text-right text-xs font-semibold text-label-secondary">
                  {Math.round((entry.cents / month.expenseCents) * 100)}%
                </span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-field-bg">
              <motion.div
                className="h-full rounded-full bg-[var(--chart-primary)]"
                initial={{ width: 0 }}
                animate={{ width: `${(entry.cents / max) * 100}%` }}
                transition={softSpring}
              />
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Subscriptions({ data }: { data: DashboardData }) {
  if (data.subscriptions.length === 0) {
    return <p className="text-label-secondary">Nenhuma cobrança recorrente encontrada ainda.</p>
  }
  return (
    <ul className="grid gap-x-8 md:grid-cols-2">
      {data.subscriptions.map((charge) => (
        <li key={charge.descriptionNorm} className="flex items-center justify-between gap-3 border-t border-[var(--separator)] py-3">
          <span className="flex min-w-0 items-center gap-3">
            <IconTile icon={Repeat} size={36} />
            <span className="min-w-0">
              <span className="block truncate font-semibold first-letter:uppercase">{charge.descriptionNorm}</span>
              <span className="block text-sm text-label-secondary">Próxima por volta de {formatDate(charge.nextDate)}</span>
            </span>
          </span>
          <span className="tabular shrink-0 font-semibold">{formatMoney(charge.averageCents)}</span>
        </li>
      ))}
    </ul>
  )
}
