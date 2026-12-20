import { describe, expect, it } from 'vitest'
import type { FinancialSnapshot } from '../pipeline/snapshot'
import type { LLMClient } from './client'
import { AiFormatError } from './errors'
import {
  adviseFinances,
  buildFinancialPrompt,
  checkAdvice,
  fallbackHeadline,
  FINANCIAL_SYSTEM,
  moneyMentions,
  unsupportedNumbers
} from './financialAdvisor'

const snapshot: FinancialSnapshot = {
  referenceMonth: '2026-11',
  incomeDetected: true,
  months: [{ month: '2026-11', incomeReais: 6000, expenseReais: 4200, balanceReais: 1800, savingsRatePercent: 30 }],
  currentMonthSoFar: { month: '2026-12', expenseReais: 2250, daysElapsed: 20, daysInMonth: 31 },
  average3Months: { incomeReais: 6000, expenseReais: 3467, balanceReais: 2533, savingsRatePercent: 42 },
  topCategories: [{ category: 'Alimentação', lastMonthReais: 1400, average3MonthsReais: 1000, sharePercent: 33 }],
  changes: [{ category: 'Alimentação', lastMonthReais: 1400, previousAverageReais: 800, changeReais: 600, changePercent: 75 }],
  uncategorizedPercent: 5,
  subscriptions: { count: 1, monthlyReais: 56, items: [{ label: 'NETFLIX.COM', category: null, monthlyReais: 56 }] },
  upcomingInstallments: [{ month: '2027-01', reais: 450 }],
  savingOpportunities: [{ kind: 'habito', label: 'IFOOD', category: 'Alimentação', monthlyReais: 600, potentialReais: 300 }],
  reserve: { cashReais: 12000, investedTotalReais: 20000, monthsOfExpenses: 3.5 }
}

const insight = (over: Record<string, unknown> = {}) => ({
  title: 'Alimentação subiu',
  detail: 'Você gastou R$ 1.400 com alimentação, R$ 600 acima da média.',
  action: 'Defina um teto de R$ 1.000 para delivery no mês.',
  monthlyImpactReais: 300,
  priority: 'alta',
  topic: 'categoria',
  ...over
})

const client = (...answers: unknown[]): LLMClient & { prompts: string[] } => {
  const prompts: string[] = []
  return {
    name: 'fake',
    model: 'm',
    prompts,
    async generateJson(prompt) {
      prompts.push(prompt)
      return JSON.stringify(answers.shift())
    }
  }
}

describe('conferência de números', () => {
  it('lê valores em reais no formato brasileiro', () => {
    expect(moneyMentions('R$ 1.234,56 e R$80 e 1.200 reais')).toEqual([1234.56, 80, 1200])
  })

  it('aceita números do resumo, o anual e a metade; recusa inventados', () => {
    expect(unsupportedNumbers('Sobram R$ 1.800 por mês, R$ 21.600 no ano.', [1800])).toEqual([])
    expect(unsupportedNumbers('Corte pela metade: R$ 300.', [600])).toEqual([])
    expect(unsupportedNumbers('Você gastou R$ 7.777 com Uber e 37% a mais.', [1800, 75])).toEqual(['R$ 7777', '37%'])
    expect(unsupportedNumbers('Corte 50% do delivery.', [])).toEqual([])
  })

  it('descarta a dica com número inventado e mantém as outras', () => {
    const result = checkAdvice(
      {
        headline: 'Em novembro, sobraram R$ 1.800.',
        insights: [
          insight(),
          insight({ title: 'Uber', detail: 'Você gastou R$ 7.777 com Uber.', action: 'Use ônibus.', monthlyImpactReais: null })
        ] as never
      },
      snapshot
    )
    expect(result.kept).toHaveLength(1)
    expect(result.kept[0]!.monthlyImpactCents).toBe(300_00)
    expect(result.rejected).toEqual([{ title: 'Uber', numbers: ['R$ 7777'] }])
    expect(result.headline).toBe('Em novembro, sobraram R$ 1.800.')
  })

  it('impacto que não bate vira "sem estimativa" e título errado vira frase do código', () => {
    const result = checkAdvice(
      { headline: 'Sobraram R$ 7.777.', insights: [insight({ monthlyImpactReais: 4321 })] as never },
      snapshot
    )
    expect(result.kept[0]!.monthlyImpactCents).toBeNull()
    expect(result.headline).toBe(fallbackHeadline(snapshot))
  })
})

describe('adviseFinances', () => {
  it('manda regras no sistema e o resumo compacto no prompt', () => {
    expect(FINANCIAL_SYSTEM).toContain('Use somente números que estão no resumo')
    expect(buildFinancialPrompt(snapshot)).toContain('"referenceMonth":"2026-11"')
  })

  it('devolve dicas conferidas, ordenadas por prioridade', async () => {
    const fake = client({
      headline: 'Em novembro, sobraram R$ 1.800.',
      insights: [
        insight({ title: 'Assinaturas', priority: 'baixa', topic: 'assinaturas', detail: 'São R$ 56 por mês.', action: 'Revise a Netflix.', monthlyImpactReais: 56 }),
        insight()
      ]
    })
    const advice = await adviseFinances(fake, snapshot, { now: () => 0 })
    expect(advice.insights.map((i) => i.title)).toEqual(['Alimentação subiu', 'Assinaturas'])
    expect(advice.referenceMonth).toBe('2026-11')
    expect(advice.discarded).toBe(0)
  })

  it('maioria com número inventado: pede de novo citando os números errados', async () => {
    const bad = insight({ detail: 'Você gastou R$ 7.777.', monthlyImpactReais: null })
    const fake = client({ headline: 'x', insights: [bad, bad] }, { headline: 'Mês ok.', insights: [insight()] })
    const advice = await adviseFinances(fake, snapshot, { now: () => 0 })
    expect(fake.prompts).toHaveLength(2)
    expect(fake.prompts[1]).toContain('R$ 7777')
    expect(advice.insights).toHaveLength(1)
  })

  it('sem nenhuma dica confiável, vira erro em vez de mostrar pela metade', async () => {
    const bad = insight({ detail: 'Você gastou R$ 7.777.' })
    const fake = client({ headline: 'x', insights: [bad] }, { headline: 'x', insights: [bad] })
    await expect(adviseFinances(fake, snapshot)).rejects.toBeInstanceOf(AiFormatError)
  })

  it('sem mês completo, explica em vez de chamar a IA', async () => {
    const fake = client()
    await expect(adviseFinances(fake, { ...snapshot, months: [] })).rejects.toThrow('mês completo')
    expect(fake.prompts).toHaveLength(0)
  })
})
