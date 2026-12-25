import { describe, expect, it } from 'vitest'
import type { Category, DashboardData, InvestmentsOverview, MonthSpending } from '@shared/types'
import { buildFinancialSnapshot, snapshotNumbers } from './snapshot'

const categories: Category[] = [
  { id: 1, name: 'Alimentação', parentId: null, color: '#000000', excludedFromSpending: false, essential: false },
  { id: 2, name: 'Transporte', parentId: null, color: '#000000', excludedFromSpending: false, essential: false },
  { id: 3, name: 'Moradia', parentId: null, color: '#000000', excludedFromSpending: false, essential: true }
]

const month = (m: string, income: number, food: number, transport: number, none = 0): MonthSpending => ({
  month: m,
  byCategory: { '1': food * 100, '2': transport * 100, '3': 2000_00, ...(none ? { none: none * 100 } : {}) },
  expenseCents: (food + transport + 2000 + none) * 100,
  incomeCents: income * 100
})

const dashboard: DashboardData = {
  months: [
    month('2026-06', 6000, 800, 300),
    month('2026-07', 6000, 800, 300),
    month('2026-08', 6000, 800, 300),
    month('2026-09', 6000, 800, 300),
    month('2026-10', 6000, 800, 300),
    month('2026-11', 6000, 1400, 300, 500),
    month('2026-12', 0, 200, 50)
  ],
  projection: [
    { month: '2026-12', postedCents: 0, installmentsCents: 100_00, recurringCents: 0, totalCents: 0 },
    { month: '2027-01', postedCents: 0, installmentsCents: 450_00, recurringCents: 0, totalCents: 0 },
    { month: '2027-02', postedCents: 0, installmentsCents: 0, recurringCents: 0, totalCents: 0 }
  ],
  subscriptions: [
    { descriptionNorm: 'NETFLIX.COM', averageCents: 55_90, occurrences: 6, lastDate: '2026-12-05', nextDate: '2027-01-05', categoryId: null }
  ],
  suggestions: [
    { kind: 'habit', label: 'IFOOD', categoryId: 1, monthlyCents: 600_00, perMonth: 8, potentialCents: 300_00, lastMonthCents: 900_00, baselineCents: 500_00 },
    { kind: 'subscriptions', label: '1 assinatura ativa', categoryId: null, monthlyCents: 55_90, perMonth: 1, potentialCents: 55_90, lastMonthCents: 55_90, baselineCents: 55_90 }
  ]
}

const investments = {
  totalCents: 20_000_00,
  allocation: [{ krakenClass: 'cash', label: 'Caixa e renda fixa', valueCents: 12_000_00, currentPercent: 60, targetPercent: 0, gapCents: 0 }]
} as unknown as InvestmentsOverview

describe('buildFinancialSnapshot', () => {
  const snapshot = buildFinancialSnapshot({ dashboard, categories, investments, today: '2026-12-20' })

  it('usa só meses completos e calcula a sobra', () => {
    expect(snapshot.referenceMonth).toBe('2026-11')
    expect(snapshot.months).toHaveLength(6)
    expect(snapshot.months.at(-1)).toEqual({
      month: '2026-11',
      incomeReais: 6000,
      expenseReais: 4200,
      balanceReais: 1800,
      savingsRatePercent: 30
    })
    expect(snapshot.currentMonthSoFar).toEqual({ month: '2026-12', expenseReais: 2250, daysElapsed: 20, daysInMonth: 31 })
  })

  it('aponta a categoria que cresceu contra a média dos 3 meses anteriores', () => {
    expect(snapshot.changes).toEqual([
      { category: 'Alimentação', lastMonthReais: 1400, previousAverageReais: 800, changeReais: 600, changePercent: 75 }
    ])
    expect(snapshot.topCategories[0]).toMatchObject({ category: 'Moradia', lastMonthReais: 2000 })
  })

  it('mede o que está sem categoria, parcelas futuras, assinaturas e reserva', () => {
    // 500 sem categoria em (3100 + 3100 + 4200)
    expect(snapshot.uncategorizedPercent).toBe(5)
    expect(snapshot.upcomingInstallments).toEqual([{ month: '2027-01', reais: 450 }])
    expect(snapshot.subscriptions).toEqual({
      count: 1,
      monthlyReais: 56,
      items: [{ label: 'NETFLIX.COM', category: null, monthlyReais: 56 }]
    })
    expect(snapshot.savingOpportunities).toEqual([
      { kind: 'habito', label: 'IFOOD', category: 'Alimentação', monthlyReais: 600, potentialReais: 300 }
    ])
    // média de gasto 3467 -> 12000 / 3467
    expect(snapshot.reserve).toEqual({ cashReais: 12000, investedTotalReais: 20000, monthsOfExpenses: 3.5 })
  })

  it('sem entradas, não inventa taxa de poupança', () => {
    const cardOnly: DashboardData = {
      ...dashboard,
      months: dashboard.months.map((m) => ({ ...m, incomeCents: 0 }))
    }
    const result = buildFinancialSnapshot({ dashboard: cardOnly, categories, investments: null, today: '2026-12-20' })
    expect(result.incomeDetected).toBe(false)
    expect(result.average3Months.savingsRatePercent).toBeNull()
    expect(result.reserve).toBeNull()
  })

  it('snapshotNumbers junta todos os números para conferência', () => {
    const numbers = snapshotNumbers(snapshot)
    expect(numbers).toContain(1800)
    expect(numbers).toContain(600)
  })
})
