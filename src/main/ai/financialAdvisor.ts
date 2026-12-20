import { z } from 'zod'
import type { FinancialAdvice, FinancialInsight, FinancialTopic } from '@shared/types'
import type { FinancialSnapshot } from '../pipeline/snapshot'
import { snapshotNumbers } from '../pipeline/snapshot'
import type { LLMClient } from './client'
import { AiFormatError } from './errors'
import { generateStructured } from './structured'

const TOPICS = ['poupanca', 'categoria', 'assinaturas', 'parcelas', 'reserva', 'habito', 'revisao', 'renda'] as const satisfies readonly FinancialTopic[]

export const FINANCIAL_SYSTEM = [
  'Você é o monia, assistente de finanças pessoais de uma pessoa no Brasil.',
  'Fale em português simples e direto, sem julgamento e sem jargão.',
  '',
  'Você recebe um resumo já calculado das finanças dela. Seu trabalho é interpretar, não calcular.',
  'Regras:',
  '- Use somente números que estão no resumo, em reais arredondados, como aparecem lá. Não crie porcentagens novas.',
  '- Não use dados de fora (inflação, Selic, CDI, cotações) e não recomende produtos, bancos ou fundos específicos.',
  '- Dê de 3 a 6 dicas, da mais importante para a menos importante, sem repetir assunto.',
  '- Cada dica: "title" curto; "detail" com no máximo 2 frases, citando o número que a sustenta;',
  '  "action" com UMA ação concreta que dá para fazer nesta semana, começando por um verbo;',
  '  "monthlyImpactReais" com quanto a ação economiza ou libera por mês, usando um valor do resumo (null se não der);',
  '  "topic" e "priority".',
  '- Prioridade "alta": sobra negativa, reserva menor que 3 meses de gasto, categoria que cresceu muito ou parcelas pesadas.',
  '- Se incomeDetected for false, não fale de sobra nem de taxa de poupança: diga que conectar a conta corrente mostraria isso.',
  '- Se uncategorizedPercent for maior que 15, inclua uma dica de revisar as transações sem categoria (topic "revisao").',
  '- Cobranças recorrentes podem incluir aluguel e contas fixas: só sugira cancelar o que parece assinatura.',
  '- "headline": uma frase que resume o mês de referência.'
].join('\n')

export function buildFinancialPrompt(snapshot: FinancialSnapshot): string {
  return [
    'Resumo financeiro (valores em reais; meses no formato AAAA-MM):',
    JSON.stringify(snapshot),
    '',
    'Formato da resposta:',
    '{"headline":"...","insights":[{"title":"...","detail":"...","action":"...","monthlyImpactReais":120,"priority":"alta","topic":"categoria"}]}'
  ].join('\n')
}

const insightSchema = z.object({
  title: z.string().min(1).max(120),
  detail: z.string().min(1).max(500),
  action: z.string().min(1).max(220),
  monthlyImpactReais: z.number().nonnegative().nullable(),
  priority: z.enum(['alta', 'media', 'baixa']),
  topic: z.enum(TOPICS)
})

export const financialAdviceSchema = z.object({
  headline: z.string().min(1).max(220),
  insights: z.array(insightSchema).min(1).max(8)
})

const financialJsonSchema = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    insights: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
          action: { type: 'string' },
          monthlyImpactReais: { type: ['number', 'null'] },
          priority: { type: 'string', enum: ['alta', 'media', 'baixa'] },
          topic: { type: 'string', enum: TOPICS }
        },
        required: ['title', 'detail', 'action', 'monthlyImpactReais', 'priority', 'topic']
      }
    }
  },
  required: ['headline', 'insights']
} as const

// ---------- Conferência dos números ----------

/** "R$ 1.234,56", "R$1234", "1.200 reais" -> 1234.56, 1234, 1200 */
const MONEY = /R\$\s?(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)|(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)\s?reais/gi
const PERCENT = /(\d+(?:,\d+)?)\s?%/g

const parseBr = (text: string) => Number(text.replace(/\./g, '').replace(',', '.'))

export function moneyMentions(text: string): number[] {
  return [...text.matchAll(MONEY)].map((m) => parseBr(m[1] ?? m[2] ?? ''))
}

export function percentMentions(text: string): number[] {
  return [...text.matchAll(PERCENT)].map((m) => parseBr(m[1] ?? ''))
}

/**
 * Valores que a IA pode citar: os do resumo, o anual (x12) e a metade (corte pela metade).
 * Tolerância: 1% ou R$ 2, o que for maior (só arredondamento; o resumo já vem em reais inteiros).
 */
export function isSupportedMoney(value: number, allowed: number[]): boolean {
  return allowed.some((base) =>
    [base, base * 12, base / 2].some((candidate) => Math.abs(Math.abs(candidate) - value) <= Math.max(2, Math.abs(candidate) * 0.01))
  )
}

/** Porcentagens: as do resumo (±2 pontos) ou redondas de 10 em 10 (ex.: "corte 50%"). */
export function isSupportedPercent(value: number, allowed: number[]): boolean {
  if (value > 0 && value <= 100 && value % 10 === 0) return true
  return allowed.some((base) => Math.abs(Math.abs(base) - value) <= 2)
}

export function unsupportedNumbers(text: string, allowed: number[]): string[] {
  return [
    ...moneyMentions(text).filter((v) => !isSupportedMoney(v, allowed)).map((v) => `R$ ${v}`),
    ...percentMentions(text).filter((v) => !isSupportedPercent(v, allowed)).map((v) => `${v}%`)
  ]
}

type RawAdvice = z.infer<typeof financialAdviceSchema>

/**
 * Separa as dicas confiáveis das que citam números fora do resumo.
 * Como conferir o troco: se o número não bate com a nota, a dica não entra.
 */
export function checkAdvice(raw: RawAdvice, snapshot: FinancialSnapshot) {
  const allowed = snapshotNumbers(snapshot)
  const kept: FinancialInsight[] = []
  const rejected: { title: string; numbers: string[] }[] = []
  for (const insight of raw.insights) {
    const numbers = unsupportedNumbers(`${insight.title} ${insight.detail} ${insight.action}`, allowed)
    if (numbers.length > 0) {
      rejected.push({ title: insight.title, numbers })
      continue
    }
    const impact = insight.monthlyImpactReais
    kept.push({
      title: insight.title,
      detail: insight.detail,
      action: insight.action,
      // Impacto que não bate com o resumo vira "sem estimativa", mas a dica fica.
      monthlyImpactCents: impact !== null && impact > 0 && isSupportedMoney(impact, allowed) ? Math.round(impact * 100) : null,
      priority: insight.priority,
      topic: insight.topic
    })
  }
  const headlineOk = unsupportedNumbers(raw.headline, allowed).length === 0
  return { kept, rejected, headline: headlineOk ? raw.headline : fallbackHeadline(snapshot) }
}

const formatReais = (value: number) => `R$ ${value.toLocaleString('pt-BR')}`

/** Frase montada no código quando a da IA cita número errado. */
export function fallbackHeadline(snapshot: FinancialSnapshot): string {
  const last = snapshot.months.at(-1)
  if (!last) return 'Ainda não há um mês completo para analisar.'
  if (!snapshot.incomeDetected) return `Em ${last.month}, você gastou ${formatReais(last.expenseReais)}.`
  return `Em ${last.month}, entraram ${formatReais(last.incomeReais)} e saíram ${formatReais(last.expenseReais)}.`
}

export interface AdviseOptions {
  onStep?: (step: string) => void
  now?: () => number
}

/**
 * Pede o panorama à IA. Se mais da metade das dicas vier com número inventado,
 * a resposta volta para a IA com a lista do que estava errado (uma nova tentativa).
 */
export async function adviseFinances(
  client: LLMClient,
  snapshot: FinancialSnapshot,
  { onStep, now = () => performance.now() }: AdviseOptions = {}
): Promise<FinancialAdvice> {
  if (snapshot.months.length === 0) {
    throw new Error('Ainda não há um mês completo de dados. Sincronize e volte depois do fechamento do mês.')
  }
  const allowed = snapshotNumbers(snapshot)
  const schema = financialAdviceSchema.superRefine((data, ctx) => {
    const bad = data.insights
      .map((i) => unsupportedNumbers(`${i.title} ${i.detail} ${i.action}`, allowed))
      .filter((n) => n.length > 0)
    if (bad.length > data.insights.length / 2) {
      ctx.addIssue({
        code: 'custom',
        message: `estes números não estão no resumo: ${[...new Set(bad.flat())].slice(0, 6).join(', ')}. Use só os valores do resumo`
      })
    }
  })

  const start = now()
  onStep?.(`Pedindo a análise à IA (${client.name}, ${client.model})`)
  const raw = await generateStructured(client, {
    system: FINANCIAL_SYSTEM,
    prompt: buildFinancialPrompt(snapshot),
    schema,
    jsonSchema: financialJsonSchema,
    temperature: 0.3,
    maxOutputTokens: 1500
  })
  onStep?.('Conferindo os números da resposta')
  const { kept, rejected, headline } = checkAdvice(raw, snapshot)
  if (kept.length === 0) throw new AiFormatError('A IA não trouxe nenhuma dica com números confiáveis. Tente gerar de novo.')
  const order = { alta: 0, media: 1, baixa: 2 }
  return {
    headline,
    insights: kept.sort((a, b) => order[a.priority] - order[b.priority]),
    referenceMonth: snapshot.referenceMonth,
    generatedAt: new Date().toISOString(),
    provider: client.name,
    model: client.model,
    durationMs: Math.round(now() - start),
    discarded: rejected.length
  }
}
