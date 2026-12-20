import type { z } from 'zod'
import type { GenerateOptions, LLMClient } from './client'
import { AiFormatError } from './errors'

export interface StructuredRequest<T> extends GenerateOptions {
  prompt: string
  schema: z.ZodType<T>
  /** Tentativas no total quando o formato vem errado (padrão 2: a original e uma correção). */
  attempts?: number
}

/**
 * Tira o JSON de dentro da resposta. Modelos pequenos às vezes embrulham em
 * ```json ... ``` ou escrevem uma frase antes, mesmo com formato pedido.
 */
export function extractJson(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const text = (fenced?.[1] ?? raw).trim()
  const start = text.search(/[[{]/)
  if (start < 0) return text
  const open = text[start]
  const end = text.lastIndexOf(open === '{' ? '}' : ']')
  return end > start ? text.slice(start, end + 1) : text.slice(start)
}

/** Explica o erro de forma curta para o próprio modelo corrigir. */
function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join('.') || '(raiz)'}: ${issue.message}`)
    .join('; ')
}

/**
 * Pede JSON, valida com Zod e, se vier errado, pede de novo dizendo o que estava errado.
 * Como um professor que devolve a prova apontando a questão: a segunda tentativa
 * costuma acertar. Erros de conexão não são repetidos aqui (sobem na hora).
 */
export async function generateStructured<T>(client: LLMClient, request: StructuredRequest<T>): Promise<T> {
  const { prompt, schema, attempts = 2, ...options } = request
  let currentPrompt = prompt
  let lastProblem = ''
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const raw = await client.generateJson(currentPrompt, options)
    let json: unknown
    try {
      json = JSON.parse(extractJson(raw))
    } catch {
      lastProblem = 'a resposta não era um JSON válido'
      currentPrompt = withCorrection(prompt, lastProblem)
      continue
    }
    const parsed = schema.safeParse(json)
    if (parsed.success) return parsed.data
    lastProblem = describeIssues(parsed.error)
    currentPrompt = withCorrection(prompt, lastProblem)
  }
  throw new AiFormatError(`A IA respondeu em um formato inválido (${lastProblem}).`)
}

function withCorrection(prompt: string, problem: string): string {
  return `${prompt}\n\nSua resposta anterior foi recusada: ${problem}. Responda de novo, somente com o JSON no formato pedido.`
}
