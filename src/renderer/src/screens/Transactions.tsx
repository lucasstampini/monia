import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Inbox,
  Landmark,
  PanelRight,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  X
} from 'lucide-react'
import { Chip } from '../components/Card'
import { Toast } from '../components/Toast'
import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react'
import type { Account, Category, Transaction, TransactionFilter } from '@shared/types'
import { CategoryLabel } from '../components/CategoryLabel'
import { Button, IconButton, Select, TextField } from '../components/controls'
import { EmptyState } from '../components/EmptyState'
import { Popover } from '../components/Popover'
import { Toolbar } from '../components/Toolbar'
import type { TransactionsFilter } from '../components/Sidebar'
import { formatDate, formatMoney, formatMonthLong, formatMonthTitle } from '../lib/format'
import { softSpring } from '../lib/motion'
import { errorMessage, useAsync } from '../lib/useAsync'

type SortKey = 'date' | 'description' | 'category' | 'amount'
type Sort = { key: SortKey; ascending: boolean }

const UNCATEGORIZED = 'none'

type GroupBy = 'statement' | 'purchase'
const GROUP_BY_KEY = 'transactions.groupBy'

/**
 * Mês do agrupamento:
 * - statement: competência (fatura no cartão, data na conta), igual ao Painel;
 * - purchase: mês da data da compra.
 */
function groupMonth(row: Transaction, groupBy: GroupBy): string {
  return groupBy === 'statement' && row.statementMonth ? row.statementMonth : row.date.slice(0, 7)
}

/** Preferência de visualização local (some sem problema se o storage falhar). */
function loadGroupBy(): GroupBy {
  try {
    return localStorage.getItem(GROUP_BY_KEY) === 'purchase' ? 'purchase' : 'statement'
  } catch {
    return 'statement'
  }
}

function compare(a: Transaction, b: Transaction, key: SortKey, categoryName: (id: number | null) => string): number {
  switch (key) {
    case 'date':
      return a.date.localeCompare(b.date) || a.id - b.id
    case 'description':
      return a.descriptionRaw.localeCompare(b.descriptionRaw, 'pt-BR')
    case 'category':
      return categoryName(a.categoryId).localeCompare(categoryName(b.categoryId), 'pt-BR')
    case 'amount':
      return a.amountCents - b.amountCents
  }
}

function Amount({ cents, className = '' }: { cents: number; className?: string }) {
  return (
    <span className={`tabular font-semibold ${cents > 0 ? 'text-income' : ''} ${className}`}>
      {cents > 0 ? '+' : ''}
      {formatMoney(cents)}
    </span>
  )
}

function sourceLabel(source: Transaction['categorySource']) {
  switch (source) {
    case 'rule':
      return { icon: Wand2, text: 'Regra' }
    case 'source':
      return { icon: Landmark, text: 'Categoria da Pluggy' }
    case 'ai':
      return { icon: Sparkles, text: 'IA' }
    case 'manual':
      return { icon: null, text: 'Manual' }
    default:
      return null
  }
}

export function Transactions({
  accounts,
  categories,
  accountId,
  initialFilter,
  dataVersion,
  onDataChanged,
  searchRef,
  onSync
}: {
  accounts: Account[]
  categories: Category[]
  accountId?: number
  initialFilter?: TransactionsFilter
  dataVersion: number
  onDataChanged: () => void
  searchRef: RefObject<HTMLInputElement | null>
  onSync: () => void
}) {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [month, setMonth] = useState(initialFilter?.month ?? '')
  const [categoryFilter, setCategoryFilter] = useState(() => {
    if (!initialFilter) return ''
    return initialFilter.categoryId === null ? UNCATEGORIZED : String(initialFilter.categoryId)
  })
  const [sort, setSort] = useState<Sort>({ key: 'date', ascending: false })
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const [groupBy, setGroupByState] = useState<GroupBy>(loadGroupBy)
  const setGroupBy = (value: GroupBy) => {
    setGroupByState(value)
    try {
      localStorage.setItem(GROUP_BY_KEY, value)
    } catch {
      // preferência só desta sessão
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 150)
    return () => clearTimeout(timer)
  }, [search])

  const filter: TransactionFilter = {
    search: debouncedSearch || undefined,
    accountId,
    month: month || undefined,
    categoryId: categoryFilter === '' ? undefined : categoryFilter === UNCATEGORIZED ? null : Number(categoryFilter)
  }
  const months = useAsync(() => window.api.listMonths(), [dataVersion])
  const list = useAsync(
    () => window.api.listTransactions(filter),
    [dataVersion, debouncedSearch, accountId, month, categoryFilter]
  )

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const categoryName = (id: number | null) => (id === null ? 'Sem categoria' : (categoriesById.get(id)?.name ?? ''))

  const rows = useMemo(() => {
    const sorted = [...(list.data ?? [])].sort((a, b) => compare(a, b, sort.key, categoryName))
    return sort.ascending ? sorted : sorted.reverse()
    // categoryName depende só de categoriesById
  }, [list.data, sort, categoriesById])

  // Divide por mês de competência (fatura no cartão, data na conta), como no Painel.
  // A ordem dos meses segue a ordenação por data; dentro do mês vale a coluna escolhida.
  const monthGroups = useMemo(() => {
    const groups = new Map<string, { month: string; rows: Transaction[]; outCents: number; inCents: number }>()
    for (const row of rows) {
      const month = groupMonth(row, groupBy)
      const group = groups.get(month) ?? { month, rows: [], outCents: 0, inCents: 0 }
      group.rows.push(row)
      if (row.amountCents < 0) group.outCents += row.amountCents
      else group.inCents += row.amountCents
      groups.set(month, group)
    }
    const ascending = sort.key === 'date' && sort.ascending
    return [...groups.values()].sort((a, b) =>
      ascending ? a.month.localeCompare(b.month) : b.month.localeCompare(a.month)
    )
  }, [rows, sort, groupBy])

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const toggleMonth = (month: string) =>
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(month)) next.delete(month)
      else next.add(month)
      return next
    })
  /** Linhas na ordem em que aparecem na tela (para navegar com as setas). */
  const visibleRows = useMemo(
    () => monthGroups.filter((g) => !collapsed.has(g.month)).flatMap((g) => g.rows),
    [monthGroups, collapsed]
  )
  const columnCount = accountId ? 4 : 5

  const selected = rows.find((row) => row.id === selectedId) ?? null
  const total = rows.reduce((sum, row) => sum + row.amountCents, 0)
  const account = accounts.find((a) => a.id === accountId)
  const activeFilters = Number(Boolean(month)) + Number(Boolean(categoryFilter))

  // Setas para cima/baixo mudam a seleção, como na list view do Finder.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      if ((event.target as HTMLElement).closest('input, select, textarea')) return
      event.preventDefault()
      const index = visibleRows.findIndex((row) => row.id === selectedId)
      const next =
        visibleRows[Math.max(0, Math.min(visibleRows.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))]
      if (next) {
        setSelectedId(next.id)
        document.getElementById(`tx-${next.id}`)?.scrollIntoView({ block: 'nearest' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visibleRows, selectedId])

  async function recategorize(transaction: Transaction, value: string) {
    const categoryId = value === UNCATEGORIZED ? null : Number(value)
    try {
      const { affected } = await window.api.updateTransactionCategory(transaction.id, categoryId)
      setNotice(
        categoryId === null
          ? 'Categoria removida.'
          : `Aprendido: "${transaction.descriptionNorm}" → ${categoryName(categoryId)}` +
              (affected > 1 ? ` (${affected} transações atualizadas)` : '')
      )
      onDataChanged()
    } catch (error) {
      setNotice(errorMessage(error))
    }
  }

  const clearNotice = useCallback(() => setNotice(null), [])

  const header = (key: SortKey, label: string, align: 'left' | 'right' = 'left') => {
    const active = sort.key === key
    const Icon = sort.ascending ? ChevronUp : ChevronDown
    return (
      <th
        scope="col"
        aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : 'none'}
        className={`sticky top-0 z-10 bg-grouped-bg px-4 pb-2 pt-1 text-sm font-semibold text-label-secondary first:pl-5 last:pr-5 ${align === 'right' ? 'text-right' : 'text-left'}`}
      >
        <button
          type="button"
          onClick={() => setSort({ key, ascending: active ? !sort.ascending : key !== 'date' && key !== 'amount' })}
          className={`inline-flex items-center gap-1 rounded-md hover:text-label ${align === 'right' ? 'flex-row-reverse' : ''} ${active ? 'text-label' : ''}`}
        >
          {label}
          <Icon size={14} strokeWidth={2.2} aria-hidden className={active ? 'opacity-100' : 'opacity-0'} />
        </button>
      </th>
    )
  }

  const empty = !list.loading && rows.length === 0
  const noData = empty && !debouncedSearch && !month && !categoryFilter && !accountId

  return (
    <>
      <Toolbar
        eyebrow={list.data ? `${rows.length} transações · saldo ${formatMoney(total)}` : account ? account.institution : undefined}
        title={account ? account.name : 'Transações'}
      >
        <div className="relative">
          <Search size={16} strokeWidth={1.8} aria-hidden className="pointer-events-none absolute left-3 top-[10px] text-label-secondary" />
          <TextField
            ref={searchRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setSearch('')}
            placeholder="Buscar"
            aria-label="Buscar transações"
            className="w-64 pl-9"
          />
        </div>
        <Popover
          trigger={({ toggle, open }) => (
            <IconButton
              onClick={toggle}
              aria-label="Filtros"
              aria-expanded={open}
              className={activeFilters ? 'text-label' : ''}
            >
              <SlidersHorizontal size={18} strokeWidth={1.8} />
              {activeFilters > 0 && (
                <span className="tabular rounded-full bg-accent-tint px-1.5 text-xs font-bold text-accent-ink">{activeFilters}</span>
              )}
            </IconButton>
          )}
        >
          <p className="mb-3 text-[15px] font-bold">Filtros</p>
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5">
            <label htmlFor="group-by" className="text-sm font-semibold text-label-secondary">
              Agrupar por
            </label>
            <Select id="group-by" value={groupBy} onChange={(event) => setGroupBy(event.target.value as GroupBy)}>
              <option value="statement">Mês da fatura</option>
              <option value="purchase">Mês da compra</option>
            </Select>
            <label htmlFor="filter-month" className="text-sm font-semibold text-label-secondary">
              Competência
            </label>
            <Select id="filter-month" value={month} onChange={(event) => setMonth(event.target.value)}>
              <option value="">Todos os meses</option>
              {(months.data ?? []).map((m) => (
                <option key={m} value={m}>
                  {formatMonthLong(m)}
                </option>
              ))}
            </Select>
            <label htmlFor="filter-category" className="text-sm font-semibold text-label-secondary">
              Categoria
            </label>
            <Select
              id="filter-category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">Todas</option>
              <option value={UNCATEGORIZED}>Sem categoria</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          {activeFilters > 0 && (
            <div className="mt-3 flex justify-end">
              <Button
                variant="plain"
                size="small"
                onClick={() => {
                  setMonth('')
                  setCategoryFilter('')
                }}
              >
                Limpar filtros
              </Button>
            </div>
          )}
        </Popover>
        <IconButton
          onClick={() => setInspectorOpen((v) => !v)}
          aria-label={inspectorOpen ? 'Ocultar inspetor' : 'Mostrar inspetor'}
          aria-pressed={inspectorOpen}
        >
          <PanelRight size={18} strokeWidth={1.8} />
        </IconButton>
      </Toolbar>

      <div className="flex min-h-0 flex-1 bg-grouped-bg">
        <div className="min-w-0 flex-1 overflow-auto px-6 pb-8">
          {activeFilters > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-2 pb-3 pt-1" aria-label="Filtros ativos">
              {month && (
                <FilterChip label={formatMonthTitle(month)} onRemove={() => setMonth('')} />
              )}
              {categoryFilter && (
                <FilterChip
                  label={categoryFilter === UNCATEGORIZED ? 'Sem categoria' : categoryName(Number(categoryFilter))}
                  onRemove={() => setCategoryFilter('')}
                />
              )}
            </div>
          )}
          {list.error && <p className="p-4 text-expense">{list.error}</p>}
          {!list.data && list.loading && <TableSkeleton />}
          {noData ? (
            <EmptyState
              icon={Inbox}
              title="Nenhuma transação ainda"
              message="Conecte suas contas pelo Meu Pluggy e sincronize para ver seus gastos aqui."
              action={
                <Button variant="primary" onClick={onSync}>
                  Sincronizar
                </Button>
              }
            />
          ) : empty ? (
            <EmptyState
              icon={Search}
              title="Nada encontrado"
              message="Nenhuma transação corresponde à busca e aos filtros."
            />
          ) : (
            <table className="w-full border-separate border-spacing-0">
              <caption className="sr-only">Transações agrupadas por mês</caption>
              <thead>
                <tr>
                  {header('date', 'Data')}
                  {header('description', 'Descrição')}
                  {header('category', 'Categoria')}
                  {!accountId && (
                    <th
                      scope="col"
                      className="sticky top-0 z-10 bg-grouped-bg px-4 pb-2 pt-1 text-left text-sm font-semibold text-label-secondary"
                    >
                      Conta
                    </th>
                  )}
                  {header('amount', 'Valor', 'right')}
                </tr>
              </thead>
              {monthGroups.map((group) => {
                const isCollapsed = collapsed.has(group.month)
                return (
                  <tbody key={group.month}>
                    <tr>
                      <th
                        scope="rowgroup"
                        colSpan={columnCount}
                        className="sticky top-[30px] z-[5] bg-grouped-bg px-0 pb-2 pt-3 text-left font-normal"
                      >
                        <button
                          type="button"
                          onClick={() => toggleMonth(group.month)}
                          aria-expanded={!isCollapsed}
                          className="press flex h-10 w-full items-center gap-3 rounded-control px-2 hover:bg-fill-quaternary"
                        >
                          <ChevronRight
                            size={16}
                            strokeWidth={2}
                            aria-hidden
                            className={`shrink-0 text-label-secondary transition-transform ${isCollapsed ? '' : 'rotate-90'}`}
                          />
                          <span className="text-[17px] font-bold tracking-[-0.02em]">{formatMonthTitle(group.month)}</span>
                          <span className="text-sm font-medium text-label-secondary">
                            {group.rows.length} transaç{group.rows.length === 1 ? 'ão' : 'ões'}
                          </span>
                          <span className="tabular ml-auto flex items-center gap-2 text-sm">
                            <Chip tone="expense">saídas {formatMoney(group.outCents)}</Chip>
                            <Chip tone="income">entradas {formatMoney(group.inCents)}</Chip>
                            <span className="pl-1 font-bold">saldo {formatMoney(group.outCents + group.inCents)}</span>
                          </span>
                        </button>
                      </th>
                    </tr>
                    {!isCollapsed &&
                      group.rows.map((row, index) => {
                        const isSelected = row.id === selectedId
                        // Cada mês vira um cartão: cantos arredondados na primeira e na última linha.
                        const edge =
                          (index === 0 ? ' [&>td:first-child]:rounded-tl-[20px] [&>td:last-child]:rounded-tr-[20px]' : '') +
                          (index === group.rows.length - 1
                            ? ' [&>td:first-child]:rounded-bl-[20px] [&>td:last-child]:rounded-br-[20px]'
                            : '')
                        return (
                          <tr
                            key={row.id}
                            id={`tx-${row.id}`}
                            onClick={() => setSelectedId(row.id)}
                            aria-selected={isSelected}
                            className={`group/row h-11 [&>td]:transition-colors ${isSelected ? '[&>td]:bg-[linear-gradient(var(--row-selected),var(--row-selected)),linear-gradient(var(--control-background),var(--control-background))] [&>td:first-child]:shadow-[inset_3px_0_0_var(--label)]' : '[&>td]:bg-control-bg hover:[&>td]:bg-row-alt'}${edge} ${index > 0 ? '[&>td]:border-t [&>td]:border-[var(--separator)]' : ''}`}
                          >
                            <td className="tabular whitespace-nowrap pl-5 pr-4 text-sm font-medium text-label-secondary">
                              {formatDate(row.date)}
                            </td>
                            <td className="max-w-0 w-1/2 px-4">
                              <span className="flex min-w-0 items-center gap-2" title={row.descriptionRaw}>
                                <span className="truncate font-semibold">
                                  {row.descriptionRaw}
                                </span>
                                {row.installmentTotal && (
                                  <span className="tabular shrink-0 rounded-full bg-field-bg px-2 py-0.5 text-xs font-bold text-label-secondary">
                                    {row.installmentCurrent}/{row.installmentTotal}
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="px-2.5">
                              <CategoryPicker
                                value={row.categoryId}
                                categories={categories}
                                categoriesById={categoriesById}
                                onChange={(value) => void recategorize(row, value)}
                              />
                            </td>
                            {!accountId && (
                              <td className="max-w-[180px] truncate px-4 text-sm text-label-secondary">{row.accountName}</td>
                            )}
                            <td className="whitespace-nowrap pl-4 pr-5 text-right">
                              <Amount cents={row.amountCents} />
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                )
              })}
            </table>
          )}
        </div>

        <AnimatePresence initial={false}>
          {inspectorOpen && (
            <motion.aside
              aria-label="Detalhes da transação"
              className="shrink-0 overflow-hidden"
              initial={{ width: 0 }}
              animate={{ width: 340 }}
              exit={{ width: 0 }}
              transition={softSpring}
            >
              <div className="h-full w-[340px] overflow-y-auto pb-6 pr-6 pt-[30px]">
                <div className="rounded-panel bg-control-bg p-6 shadow-card">
                {selected ? (
                  <Inspector
                    transaction={selected}
                    categories={categories}
                    onChange={(value) => void recategorize(selected, value)}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 py-10 text-center">
                    <span className="inline-flex size-12 items-center justify-center rounded-[16px] bg-field-bg text-label-secondary">
                      <PanelRight size={22} strokeWidth={1.6} aria-hidden />
                    </span>
                    <p className="font-semibold">Nenhuma selecionada</p>
                    <p className="text-sm text-label-secondary">Clique numa linha ou use as setas para ver os detalhes aqui.</p>
                  </div>
                )}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <Toast message={notice} onClose={clearNotice} />
    </>
  )
}

/** Select nativo disfarçado de rótulo: mostra a categoria e vira menu ao clicar. */
function CategoryPicker({
  value,
  categories,
  categoriesById,
  onChange
}: {
  value: number | null
  categories: Category[]
  categoriesById: Map<number, Category>
  onChange: (value: string) => void
}) {
  return (
    <label className="relative flex h-8 max-w-[210px] items-center rounded-full px-2.5 text-sm font-medium hover:bg-field-bg">
      <CategoryLabel category={value === null ? undefined : categoriesById.get(value)} />
      <select
        aria-label="Categoria"
        value={value ?? UNCATEGORIZED}
        onChange={(event) => onChange(event.target.value)}
        onClick={(event) => event.stopPropagation()}
        className="absolute inset-0 cursor-default appearance-none opacity-0"
      >
        <option value={UNCATEGORIZED}>Sem categoria</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  )
}

function Inspector({
  transaction,
  categories,
  onChange
}: {
  transaction: Transaction
  categories: Category[]
  onChange: (value: string) => void
}) {
  const source = sourceLabel(transaction.categorySource)
  const rows: [string, string][] = [
    ['Data da compra', formatDate(transaction.date)],
    [
      'Competência',
      transaction.statementMonth
        ? `Fatura que fecha em ${formatMonthLong(transaction.statementMonth)}`
        : formatMonthLong(transaction.date.slice(0, 7))
    ],
    ['Conta', transaction.accountName]
  ]
  if (transaction.installmentTotal) {
    rows.push(['Parcela', `${transaction.installmentCurrent} de ${transaction.installmentTotal}`])
  }

  return (
    <div>
      <p className="select-text break-words text-[15px] font-bold leading-5">{transaction.descriptionRaw}</p>
      <div className="metric mt-3 text-[40px]">
        <Amount cents={transaction.amountCents} className="!font-light" />
      </div>

      <dl className="mt-5 divide-y divide-[var(--separator)] rounded-tile bg-grouped-bg px-4">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 py-2.5 text-sm">
            <dt className="shrink-0 font-semibold text-label-secondary">{label}</dt>
            <dd className="tabular min-w-0 text-right font-medium">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <label htmlFor="inspector-category" className="mb-1.5 mt-5 block text-sm font-bold">
        Categoria
      </label>
      <Select
        id="inspector-category"
        className="w-full"
        value={transaction.categoryId ?? UNCATEGORIZED}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value={UNCATEGORIZED}>Sem categoria</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      {source && (
        <div className="mt-2.5">
          <Chip tone={transaction.categorySource === 'ai' ? 'info' : 'neutral'} icon={source.icon ?? undefined}>
            Definida por: {source.text}
          </Chip>
        </div>
      )}
      <p className="mt-3 text-sm leading-5 text-label-secondary">
        Ao corrigir, o app cria uma regra para “{transaction.descriptionNorm}” e aplica às transações iguais.
      </p>
    </div>
  )
}

/** Filtro ativo em pílula, com botão para remover. */
function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-8 items-center gap-1 rounded-full bg-control-bg pl-3 pr-1 text-sm font-semibold shadow-card">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remover filtro ${label}`}
        className="press inline-flex size-6 items-center justify-center rounded-full text-label-secondary hover:bg-field-bg hover:text-label"
      >
        <X size={13} strokeWidth={2.2} aria-hidden />
      </button>
    </span>
  )
}

/** Esqueleto da tabela enquanto a lista carrega. */
function TableSkeleton() {
  return (
    <div className="space-y-2 pt-10" aria-busy="true" aria-label="Carregando transações">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="skeleton h-11 rounded-tile" />
      ))}
    </div>
  )
}
