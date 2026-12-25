import type { Category, CategorySource, Rule } from '@shared/types'
import { anonymize, scrubDescription } from '../ai/anonymize'
import { AiFormatError, AiUnavailableError } from '../ai/errors'
import type { CategoryExample, LLMProvider } from '../ai/provider'
import { findMatchingRule } from './rules'
import { mapSourceCategory } from './sourceCategory'

export interface CategorizeItem {
  descriptionNorm: string
  amountCents: number
  date: string
  /** Categoria crua da fonte (Pluggy), se houver. */
  sourceCategory?: string | null
}

export interface CategoryResult {
  categoryId: number | null
  source: CategorySource | null
}

export interface CategorizeContext {
  /** Regras já ordenadas por `sortRules`. */
  rules: Rule[]
  categories: Category[]
  /** Cache da IA por descrição normalizada (null = IA já respondeu "não sei"). */
  aiCache: Map<string, number | null>
  provider: LLMProvider | null
  /** Exemplos do próprio usuário (descrições já limpas), mandados junto com cada lote. */
  examples?: CategoryExample[]
  /** Lote menor = prompt menor = menos erro em modelo local pequeno. */
  batchSize?: number
  /** Chamado antes de cada lote enviado à IA (lote atual começando em 1, total de lotes). */
  onBatch?: (batch: number, totalBatches: number) => void
}

export interface CategorizeOutput {
  results: CategoryResult[]
  /** Novas respostas da IA para gravar no cache. */
  newCacheEntries: Map<string, number | null>
  errors: string[]
}

const UNCATEGORIZED: CategoryResult = { categoryId: null, source: null }

/**
 * Camadas que não chamam a IA: regras -> categoria da fonte -> cache da IA.
 * Retorna `undefined` quando nenhuma camada sabe (candidato à IA);
 * `UNCATEGORIZED` quando a IA já respondeu "não sei" antes.
 */
export function resolveWithoutAi(
  item: CategorizeItem,
  context: Pick<CategorizeContext, 'rules' | 'categories' | 'aiCache'>
): CategoryResult | undefined {
  const rule = findMatchingRule(context.rules, item.descriptionNorm)
  if (rule) return { categoryId: rule.categoryId, source: 'rule' }

  const sourceName = mapSourceCategory(item.sourceCategory)
  const fromSource = sourceName ? context.categories.find((c) => c.name === sourceName) : undefined
  if (fromSource) return { categoryId: fromSource.id, source: 'source' }

  if (context.aiCache.has(item.descriptionNorm)) {
    const cached = context.aiCache.get(item.descriptionNorm) ?? null
    return cached === null ? UNCATEGORIZED : { categoryId: cached, source: 'ai' }
  }
  return undefined
}

/**
 * Categoriza em camadas: regras -> categoria da fonte -> cache da IA -> IA -> "Sem categoria".
 * A IA só vê o que as camadas anteriores não resolveram, e cada descrição é enviada uma única vez.
 */
export async function categorize(items: CategorizeItem[], context: CategorizeContext): Promise<CategorizeOutput> {
  const results: CategoryResult[] = items.map(() => UNCATEGORIZED)
  const newCacheEntries = new Map<string, number | null>()
  const errors: string[] = []
  const pendingByDescription = new Map<string, number[]>()

  items.forEach((item, index) => {
    const resolved = resolveWithoutAi(item, context)
    if (resolved) {
      results[index] = resolved
      return
    }
    const indexes = pendingByDescription.get(item.descriptionNorm) ?? []
    indexes.push(index)
    pendingByDescription.set(item.descriptionNorm, indexes)
  })

  if (!context.provider || pendingByDescription.size === 0) {
    return { results, newCacheEntries, errors }
  }

  const provider = context.provider
  const validIds = new Set(context.categories.map((c) => c.id))
  const descriptions = [...pendingByDescription.keys()]
  const batchSize = context.batchSize ?? 20
  let unavailable = false

  /**
   * Manda um lote. Se a IA responder fora do formato mesmo depois da nova tentativa,
   * divide o lote ao meio e tenta cada metade: como desatar um nó, um pedaço de cada vez.
   * Se a IA estiver fora do ar, para tudo (os próximos lotes falhariam igual).
   */
  const sendBatch = async (batch: string[]): Promise<void> => {
    if (unavailable) return
    // Uma transação representativa por descrição.
    const samples = batch.map((description) => items[pendingByDescription.get(description)![0]!]!)
    const payload = anonymize(samples)
    try {
      const suggestions = await provider.categorize(payload, context.categories, context.examples ?? [])
      const byRef = new Map(suggestions.map((s) => [s.ref, s.categoryId]))
      batch.forEach((description, ref) => {
        const raw = byRef.get(ref)
        const categoryId = raw !== undefined && raw !== null && validIds.has(raw) ? raw : null
        // Só cacheia o que a IA de fato respondeu; ausentes podem ser tentados de novo.
        if (raw !== undefined) newCacheEntries.set(description, categoryId)
        if (categoryId === null) return
        for (const index of pendingByDescription.get(description)!) {
          results[index] = { categoryId, source: 'ai' }
        }
      })
    } catch (error) {
      if (error instanceof AiFormatError && batch.length > 1) {
        const middle = Math.ceil(batch.length / 2)
        await sendBatch(batch.slice(0, middle))
        await sendBatch(batch.slice(middle))
        return
      }
      if (error instanceof AiUnavailableError) unavailable = true
      errors.push(`IA (${provider.name}): ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const totalBatches = Math.ceil(descriptions.length / batchSize)
  for (let start = 0; start < descriptions.length && !unavailable; start += batchSize) {
    context.onBatch?.(start / batchSize + 1, totalBatches)
    await sendBatch(descriptions.slice(start, start + batchSize))
  }

  return { results, newCacheEntries, errors }
}

/**
 * Escolhe exemplos para a IA a partir do que o usuário já categorizou (regras e correções):
 * as descrições mais frequentes de cada categoria, já limpas, poucas por categoria
 * para o prompt continuar curto. Funciona como "few-shot": a IA imita as suas escolhas.
 */
export function pickExamples(
  rows: { descriptionNorm: string; categoryId: number }[],
  perCategory = 2,
  max = 30
): CategoryExample[] {
  const counts = new Map<string, { categoryId: number; count: number }>()
  for (const row of rows) {
    const key = `${row.categoryId}|${row.descriptionNorm}`
    const entry = counts.get(key) ?? { categoryId: row.categoryId, count: 0 }
    entry.count += 1
    counts.set(key, entry)
  }
  const byCategory = new Map<number, { description: string; count: number }[]>()
  for (const [key, { categoryId, count }] of counts) {
    const description = scrubDescription(key.slice(key.indexOf('|') + 1))
    const list = byCategory.get(categoryId) ?? []
    if (!list.some((e) => e.description === description)) list.push({ description, count })
    byCategory.set(categoryId, list)
  }
  const examples: CategoryExample[] = []
  // Uma rodada por "posição": primeiro o mais frequente de cada categoria, depois o segundo...
  for (let position = 0; position < perCategory; position++) {
    for (const [categoryId, list] of byCategory) {
      const sorted = list.sort((a, b) => b.count - a.count)
      const pick = sorted[position]
      if (pick && examples.length < max) examples.push({ description: pick.description, categoryId })
    }
  }
  return examples
}
