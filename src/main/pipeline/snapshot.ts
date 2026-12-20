import type { Category, DashboardData, InvestmentsOverview, SavingSuggestion } from '@shared/types'
import { scrubDescription } from '../ai/anonymize'
import { addMonths } from './normalize'

/**
 * Retrato do panorama financeiro, calculado no código e mandado à IA.
 * A IA não faz conta: recebe a planilha pronta e só interpreta.
 * Valores em reais inteiros (fáceis de citar e de conferir depois).
 */
export interface FinancialSnapshot {
  /** Último mês completo (o atual ainda está em andamento). */
  referenceMonth: string
  /** false quando só há cartão conectado: sem entradas, não dá para falar de sobra. */
  incomeDetected: boolean
  months: { month: string; incomeReais: number; expenseReais: number; balanceReais: number; savingsRatePercent: number | null }[]
  currentMonthSoFar: { month: string; expenseReais: number; daysElapsed: number; daysInMonth: number }
  average3Months: { incomeReais: number; expenseReais: number; balanceReais: number; savingsRatePercent: number | null }
  topCategories: { category: string; lastMonthReais: number; average3MonthsReais: number; sharePercent: number }[]
  /** Maiores variações do último mês contra a média dos 3 anteriores. */
  changes: { category: string; lastMonthReais: number; previousAverageReais: number; changeReais: number; changePercent: number | null }[]
  /** Parte do gasto dos últimos 3 meses que está sem categoria. */
  uncategorizedPercent: number
  /** Cobranças mensais recorrentes (assinaturas, mas também aluguel e contas fixas). */
  subscriptions: { count: number; monthlyReais: number; items: { label: string; category: string | null; monthlyReais: number }[] }
  /** Parcelas já compromissadas nos próximos meses. */
  upcomingInstallments: { month: string; reais: number }[]
  /** Oportunidades já calculadas pelas regras do app (hábitos e altas). */
  savingOpportunities: { kind: 'habito' | 'alta'; label: string; category: string | null; monthlyReais: number; potentialReais: number }[]
  /** Reserva: caixa e renda fixa dividido pelo gasto médio. Null sem investimentos sincronizados. */
  reserve: { cashReais: number; investedTotalReais: number; monthsOfExpenses: number | null } | null
}

export interface SnapshotInput {
  /** Dashboard com pelo menos 7 meses (o atual e 6 completos). */
  dashboard: DashboardData
  categories: Category[]
  investments: InvestmentsOverview | null
  /** Data de hoje (YYYY-MM-DD). */
  today: string
}

const MAX_TOP_CATEGORIES = 6
const MAX_SUBSCRIPTION_ITEMS = 8
/** Variação mínima para ser relevante: R$ 50 e 20%. */
const MIN_CHANGE_REAIS = 50
const MIN_CHANGE_RATIO = 0.2

const reais = (cents: number) => Math.round(cents / 100)
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)
const rate = (balance: number, income: number) => (income > 0 ? Math.round((balance / income) * 100) : null)

function daysInMonth(month: string): number {
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year!, m!, 0)).getUTCDate()
}

export function buildFinancialSnapshot({ dashboard, categories, investments, today }: SnapshotInput): FinancialSnapshot {
  const currentMonth = today.slice(0, 7)
  const referenceMonth = addMonths(currentMonth, -1)
  const names = new Map(categories.map((c) => [String(c.id), c.name]))
  const nameOf = (key: string) => (key === 'none' ? 'Sem categoria' : (names.get(key) ?? 'Outra'))

  const complete = dashboard.months.filter((m) => m.month < currentMonth).slice(-6)
  const current = dashboard.months.find((m) => m.month === currentMonth)
  const last3 = complete.slice(-3)
  const previous3 = complete.slice(-4, -1)
  const last = complete.at(-1)

  const months = complete.map((m) => ({
    month: m.month,
    incomeReais: reais(m.incomeCents),
    expenseReais: reais(m.expenseCents),
    balanceReais: reais(m.incomeCents - m.expenseCents),
    savingsRatePercent: rate(m.incomeCents - m.expenseCents, m.incomeCents)
  }))

  const avgIncome = average(last3.map((m) => m.incomeCents))
  const avgExpense = average(last3.map((m) => m.expenseCents))

  // Categorias: último mês completo e média dos 3 últimos.
  const keys = new Set(complete.flatMap((m) => Object.keys(m.byCategory)))
  const lastOf = (key: string) => last?.byCategory[key] ?? 0
  const avgOf = (list: typeof complete, key: string) => average(list.map((m) => m.byCategory[key] ?? 0))
  const lastTotal = last?.expenseCents ?? 0

  const topCategories = [...keys]
    .filter((key) => key !== 'none')
    .map((key) => ({
      category: nameOf(key),
      lastMonthReais: reais(lastOf(key)),
      average3MonthsReais: reais(avgOf(last3, key)),
      sharePercent: lastTotal > 0 ? Math.round((lastOf(key) / lastTotal) * 100) : 0
    }))
    .filter((c) => c.lastMonthReais > 0 || c.average3MonthsReais > 0)
    .sort((a, b) => b.lastMonthReais - a.lastMonthReais)
    .slice(0, MAX_TOP_CATEGORIES)

  const allChanges = [...keys]
    .filter((key) => key !== 'none')
    .map((key) => {
      const lastCents = lastOf(key)
      const previousCents = avgOf(previous3, key)
      return {
        category: nameOf(key),
        lastMonthReais: reais(lastCents),
        previousAverageReais: reais(previousCents),
        changeReais: reais(lastCents - previousCents),
        changePercent: previousCents > 0 ? Math.round(((lastCents - previousCents) / previousCents) * 100) : null
      }
    })
    .filter(
      (c) =>
        Math.abs(c.changeReais) >= MIN_CHANGE_REAIS &&
        (c.previousAverageReais === 0 || Math.abs(c.changeReais) >= c.previousAverageReais * MIN_CHANGE_RATIO)
    )
  const risers = allChanges.filter((c) => c.changeReais > 0).sort((a, b) => b.changeReais - a.changeReais).slice(0, 3)
  const fallers = allChanges.filter((c) => c.changeReais < 0).sort((a, b) => a.changeReais - b.changeReais).slice(0, 2)

  const spent3 = last3.reduce((sum, m) => sum + m.expenseCents, 0)
  const uncategorized3 = last3.reduce((sum, m) => sum + (m.byCategory['none'] ?? 0), 0)

  const subscriptionItems = dashboard.subscriptions
    .map((s) => ({
      label: scrubDescription(s.descriptionNorm),
      category: s.categoryId === null ? null : (names.get(String(s.categoryId)) ?? null),
      monthlyReais: reais(s.averageCents)
    }))
    .sort((a, b) => b.monthlyReais - a.monthlyReais)

  const cashCents = investments?.allocation.find((a) => a.krakenClass === 'cash')?.valueCents ?? 0
  const reserve =
    investments && investments.totalCents > 0
      ? {
          cashReais: reais(cashCents),
          investedTotalReais: reais(investments.totalCents),
          monthsOfExpenses: avgExpense > 0 ? Math.round((cashCents / avgExpense) * 10) / 10 : null
        }
      : null

  return {
    referenceMonth,
    incomeDetected: complete.some((m) => m.incomeCents > 0),
    months,
    currentMonthSoFar: {
      month: currentMonth,
      expenseReais: reais(current?.expenseCents ?? 0),
      daysElapsed: Number(today.slice(8, 10)),
      daysInMonth: daysInMonth(currentMonth)
    },
    average3Months: {
      incomeReais: reais(avgIncome),
      expenseReais: reais(avgExpense),
      balanceReais: reais(avgIncome - avgExpense),
      savingsRatePercent: rate(avgIncome - avgExpense, avgIncome)
    },
    topCategories,
    changes: [...risers, ...fallers],
    uncategorizedPercent: spent3 > 0 ? Math.round((uncategorized3 / spent3) * 100) : 0,
    subscriptions: {
      count: subscriptionItems.length,
      monthlyReais: subscriptionItems.reduce((sum, s) => sum + s.monthlyReais, 0),
      items: subscriptionItems.slice(0, MAX_SUBSCRIPTION_ITEMS)
    },
    upcomingInstallments: dashboard.projection
      .filter((p) => p.month > currentMonth && p.installmentsCents > 0)
      .slice(0, 3)
      .map((p) => ({ month: p.month, reais: reais(p.installmentsCents) })),
    savingOpportunities: dashboard.suggestions
      .filter((s): s is SavingSuggestion & { kind: 'habit' | 'growth' } => s.kind !== 'subscriptions')
      .map((s) => ({
        kind: s.kind === 'habit' ? ('habito' as const) : ('alta' as const),
        label: scrubDescription(s.label),
        category: s.categoryId === null ? null : (names.get(String(s.categoryId)) ?? null),
        monthlyReais: reais(s.monthlyCents),
        potentialReais: reais(s.potentialCents)
      })),
    reserve
  }
}

/** Todos os números do retrato, para conferir o que a IA citar. */
export function snapshotNumbers(snapshot: FinancialSnapshot): number[] {
  const numbers: number[] = []
  const walk = (value: unknown): void => {
    if (typeof value === 'number') numbers.push(value)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(snapshot)
  return numbers
}
