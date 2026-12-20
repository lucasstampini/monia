import { z } from 'zod'
import type { Category } from '@shared/types'
import type { LLMClient } from './client'
import { generateStructured } from './structured'

/** O que pode sair do app rumo a uma IA: nada além disto. */
export interface AnonymizedTransaction {
  ref: number
  description: string
  amountCents: number
  date: string
}

export interface CategorySuggestion {
  ref: number
  categoryId: number | null
}

/** Exemplo já categorizado pelo próprio usuário (regra ou correção), com descrição já limpa. */
export interface CategoryExample {
  description: string
  categoryId: number
}

/** Interface única para qualquer modelo (Ollama local, Gemini, ...). */
export interface LLMProvider {
  readonly name: string
  categorize(
    transactions: AnonymizedTransaction[],
    categories: Category[],
    examples?: CategoryExample[]
  ): Promise<CategorySuggestion[]>
}

/**
 * Categorizador sobre qualquer cliente de IA: monta o prompt, pede JSON e valida a resposta.
 * Formato errado depois da nova tentativa vira AiFormatError (quem chama decide se divide o lote).
 */
export function categorizerFrom(client: LLMClient): LLMProvider {
  return {
    name: client.name,
    async categorize(transactions, categories, examples = []) {
      const data = await generateStructured(client, {
        system: CATEGORIZATION_SYSTEM,
        prompt: buildPrompt(transactions, categories, examples),
        schema: categorizationResponseSchema,
        jsonSchema: categorizationJsonSchema,
        temperature: 0,
        // ~15 tokens por item da resposta, com folga.
        maxOutputTokens: 200 + transactions.length * 25
      })
      return sanitizeSuggestions(data, new Set(categories.map((c) => c.id)))
    }
  }
}

/** Formato que exigimos da IA. Qualquer coisa fora disso é recusada. */
export const categorizationResponseSchema = z.object({
  results: z.array(
    z.object({
      ref: z.number().int(),
      categoryId: z.number().int().nullable()
    })
  )
})

/** JSON Schema equivalente, usado como "structured output" nos provedores que suportam. */
export const categorizationJsonSchema = {
  type: 'object',
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          ref: { type: 'integer' },
          categoryId: { type: ['integer', 'null'] }
        },
        required: ['ref', 'categoryId']
      }
    }
  },
  required: ['results']
} as const

/**
 * Dicas do que entra em cada categoria padrão. Modelo pequeno erra muito
 * "Alimentação x Mercado" e "Serviços x Compras" sem isso.
 * Categorias criadas pelo usuário vão só com o nome.
 */
const CATEGORY_HINTS: Record<string, string> = {
  Alimentação: 'restaurante, lanchonete, padaria, café, delivery (iFood, Rappi)',
  Mercado: 'supermercado, atacadão, hortifruti, açougue',
  Transporte: 'Uber, 99, táxi, combustível, estacionamento, pedágio, ônibus, metrô',
  Moradia: 'aluguel, condomínio, luz, água, gás, internet de casa',
  Saúde: 'farmácia, drogaria, consulta, exame, plano de saúde, academia',
  Lazer: 'cinema, show, bar, jogos, eventos',
  Assinaturas: 'streaming, apps e serviços cobrados todo mês',
  Compras: 'lojas, e-commerce (Amazon, Mercado Livre, Shopee), roupas, eletrônicos',
  Educação: 'curso, faculdade, livros, escola',
  Viagem: 'passagem aérea, hotel, Airbnb, câmbio',
  Serviços: 'cabeleireiro, lavanderia, conserto, telefone celular',
  'Impostos e taxas': 'IOF, tarifa bancária, anuidade, juros, multa, impostos',
  Renda: 'salário, pagamento recebido, rendimento (valores positivos)',
  'Pagamento de fatura': 'pagamento da fatura do cartão',
  'Transferência entre contas': 'transferência entre contas do próprio titular',
  Investimentos: 'aplicação, resgate, corretora, CDB, tesouro'
}

const CATEGORIZATION_SYSTEM = [
  'Você categoriza transações financeiras brasileiras (cartão de crédito e conta corrente).',
  'Regras:',
  '- Valores negativos são gastos; positivos são créditos, estornos ou recebimentos.',
  '- Escolha UMA categoria por transação, usando o id da lista. Nunca invente ids.',
  '- Siga os exemplos do usuário: descrições parecidas vão para a mesma categoria.',
  '- Se não reconhecer o estabelecimento com segurança, use null. Errar é pior que deixar sem categoria.',
  '- "[destinatario]" é uma pessoa ou empresa anonimizada; Pix para pessoas quase sempre é null.',
  '- Responda somente JSON, com um item para cada ref recebida.'
].join('\n')

export function buildPrompt(
  transactions: AnonymizedTransaction[],
  categories: Category[],
  examples: CategoryExample[] = []
): string {
  const categoryList = categories
    .map((c) => (CATEGORY_HINTS[c.name] ? `${c.id}: ${c.name} (${CATEGORY_HINTS[c.name]})` : `${c.id}: ${c.name}`))
    .join('\n')
  const items = transactions
    .map((t) => `${t.ref} | ${t.date} | ${(t.amountCents / 100).toFixed(2)} | ${t.description}`)
    .join('\n')
  const exampleBlock =
    examples.length > 0
      ? ['', 'Exemplos já categorizados pelo usuário (descrição -> id):', ...examples.map((e) => `${e.description} -> ${e.categoryId}`)]
      : []
  return [
    'Categorias (id: nome e o que costuma entrar):',
    categoryList,
    ...exampleBlock,
    '',
    'Transações (ref | data | valor | descrição):',
    items,
    '',
    'Formato: {"results":[{"ref":0,"categoryId":1},{"ref":1,"categoryId":null}]}'
  ].join('\n')
}

/** Ids inexistentes viram null: a IA nunca consegue criar categoria nem "chutar" fora da lista. */
export function sanitizeSuggestions(
  data: z.infer<typeof categorizationResponseSchema>,
  validCategoryIds: Set<number>
): CategorySuggestion[] {
  return data.results.map((r) => ({
    ref: r.ref,
    categoryId: r.categoryId !== null && validCategoryIds.has(r.categoryId) ? r.categoryId : null
  }))
}

/** Valida a resposta crua da IA (JSON quebrado ou fora do schema = lista vazia). */
export function parseCategorization(raw: string, validCategoryIds: Set<number>): CategorySuggestion[] {
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return []
  }
  const parsed = categorizationResponseSchema.safeParse(json)
  return parsed.success ? sanitizeSuggestions(parsed.data, validCategoryIds) : []
}
