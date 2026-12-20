import { describe, expect, it } from 'vitest'
import type { Category, Rule } from '@shared/types'
import type { AnonymizedTransaction, LLMProvider } from '../ai/provider'
import { AiFormatError, AiUnavailableError } from '../ai/errors'
import { categorize, pickExamples } from './categorize'

const categories: Category[] = [
  { id: 1, name: 'Alimentação', parentId: null, color: '#FF9500', excludedFromSpending: false, essential: false },
  { id: 2, name: 'Transporte', parentId: null, color: '#007AFF', excludedFromSpending: false, essential: false }
]
const rules: Rule[] = [{ id: 1, pattern: 'UBER', matchType: 'contains', categoryId: 2, priority: 0, origin: 'manual' }]

function fakeProvider(answer: (t: AnonymizedTransaction) => number | null) {
  const calls: AnonymizedTransaction[][] = []
  const provider: LLMProvider = {
    name: 'fake',
    async categorize(transactions) {
      calls.push(transactions)
      return transactions.map((t) => ({ ref: t.ref, categoryId: answer(t) }))
    }
  }
  return { provider, calls }
}

const item = (descriptionNorm: string) => ({ descriptionNorm, amountCents: -1000, date: '2024-05-01' })

describe('categorize', () => {
  it('regras primeiro; IA só no que sobrou, uma vez por descrição', async () => {
    const { provider, calls } = fakeProvider(() => 1)
    const output = await categorize([item('UBER TRIP'), item('RESTAURANTE X'), item('RESTAURANTE X')], {
      rules,
      categories,
      aiCache: new Map(),
      provider
    })
    expect(output.results).toEqual([
      { categoryId: 2, source: 'rule' },
      { categoryId: 1, source: 'ai' },
      { categoryId: 1, source: 'ai' }
    ])
    expect(calls).toHaveLength(1)
    expect(calls[0]).toHaveLength(1)
    expect(output.newCacheEntries.get('RESTAURANTE X')).toBe(1)
  })

  it('usa o cache sem chamar a IA', async () => {
    const { provider, calls } = fakeProvider(() => 2)
    const output = await categorize([item('PADARIA')], {
      rules,
      categories,
      aiCache: new Map([['PADARIA', 1]]),
      provider
    })
    expect(output.results[0]).toEqual({ categoryId: 1, source: 'ai' })
    expect(calls).toHaveLength(0)
  })

  it('id inventado pela IA vira "Sem categoria"', async () => {
    const { provider } = fakeProvider(() => 999)
    const output = await categorize([item('LOJA')], { rules, categories, aiCache: new Map(), provider })
    expect(output.results[0]).toEqual({ categoryId: null, source: null })
  })

  it('falha da IA não derruba nada', async () => {
    const provider: LLMProvider = {
      name: 'quebrado',
      async categorize() {
        throw new Error('offline')
      }
    }
    const output = await categorize([item('LOJA')], { rules, categories, aiCache: new Map(), provider })
    expect(output.results[0]).toEqual({ categoryId: null, source: null })
    expect(output.errors[0]).toContain('offline')
  })

  it('usa a categoria da fonte antes da IA, mas regra vence', async () => {
    const { provider, calls } = fakeProvider(() => 1)
    const output = await categorize(
      [
        { ...item('99 TECNOLOGIA'), sourceCategory: 'Taxi and ride-hailing' },
        { ...item('UBER TRIP'), sourceCategory: 'Food delivery' }
      ],
      { rules, categories, aiCache: new Map(), provider }
    )
    expect(output.results).toEqual([
      { categoryId: 2, source: 'source' },
      { categoryId: 2, source: 'rule' }
    ])
    expect(calls).toHaveLength(0)
  })

  it('Pix para terceiros não é traduzido e segue para a IA', async () => {
    const { calls, provider } = fakeProvider(() => null)
    const output = await categorize([{ ...item('PIX FULANO'), sourceCategory: 'Transfer - PIX' }], {
      rules,
      categories,
      aiCache: new Map(),
      provider
    })
    expect(calls).toHaveLength(1)
    expect(output.results[0]).toEqual({ categoryId: null, source: null })
  })

  it('sem provedor, o que as regras não resolvem fica sem categoria', async () => {
    const output = await categorize([item('LOJA')], { rules, categories, aiCache: new Map(), provider: null })
    expect(output.results[0]).toEqual({ categoryId: null, source: null })
  })
})

describe('categorize: lotes e exemplos', () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => item(`LOJA ${String.fromCharCode(65 + i)}`))

  it('lote que volta fora do formato é dividido ao meio e nada se perde', async () => {
    const sizes: number[] = []
    const provider: LLMProvider = {
      name: 'exigente',
      async categorize(transactions) {
        sizes.push(transactions.length)
        if (transactions.length > 2) throw new AiFormatError('formato inválido')
        return transactions.map((t) => ({ ref: t.ref, categoryId: 1 }))
      }
    }
    const output = await categorize(many(8), { rules: [], categories, aiCache: new Map(), provider, batchSize: 8 })
    expect(sizes).toEqual([8, 4, 2, 2, 4, 2, 2])
    expect(output.results.every((r) => r.categoryId === 1)).toBe(true)
    expect(output.errors).toEqual([])
  })

  it('IA fora do ar: para no primeiro lote em vez de insistir em todos', async () => {
    let calls = 0
    const provider: LLMProvider = {
      name: 'Ollama',
      async categorize() {
        calls++
        throw new AiUnavailableError('Não consegui falar com o Ollama. Ele está aberto?')
      }
    }
    const output = await categorize(many(10), { rules: [], categories, aiCache: new Map(), provider, batchSize: 2 })
    expect(calls).toBe(1)
    expect(output.errors).toHaveLength(1)
    expect(output.errors[0]).toContain('Ele está aberto?')
  })

  it('manda os exemplos do usuário junto com cada lote', async () => {
    const seen: unknown[] = []
    const provider: LLMProvider = {
      name: 'fake',
      async categorize(transactions, _categories, examples) {
        seen.push(examples)
        return transactions.map((t) => ({ ref: t.ref, categoryId: null }))
      }
    }
    const examples = [{ description: 'PADARIA BOM PAO', categoryId: 1 }]
    await categorize([item('LOJA')], { rules: [], categories, aiCache: new Map(), provider, examples })
    expect(seen).toEqual([examples])
  })
})

describe('pickExamples', () => {
  it('pega as descrições mais frequentes de cada categoria, já limpas', () => {
    const rows = [
      { descriptionNorm: 'IFOOD', categoryId: 1 },
      { descriptionNorm: 'IFOOD', categoryId: 1 },
      { descriptionNorm: 'PADARIA', categoryId: 1 },
      { descriptionNorm: 'RESTAURANTE', categoryId: 1 },
      { descriptionNorm: 'TRANSFERENCIA ENVIADA PELO PIX JOAO DA SILVA', categoryId: 2 }
    ]
    expect(pickExamples(rows, 2, 10)).toEqual([
      { description: 'IFOOD', categoryId: 1 },
      { description: 'TRANSFERENCIA ENVIADA PELO PIX [destinatario]', categoryId: 2 },
      { description: 'PADARIA', categoryId: 1 }
    ])
  })

  it('respeita o máximo', () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ descriptionNorm: `LOJA ${i}`, categoryId: i }))
    expect(pickExamples(rows, 2, 30)).toHaveLength(30)
  })
})
