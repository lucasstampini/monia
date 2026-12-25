import { z } from 'zod'
import type { GenerateOptions, LLMClient } from './client'
import { AiUnavailableError } from './errors'
import { httpError } from './http'

const responseSchema = z.object({ message: z.object({ content: z.string() }) })

/** Estimativa conservadora para português: ~3 caracteres por token. */
const CHARS_PER_TOKEN = 3
const MIN_CONTEXT = 4096
/** 16k cabe folgado em 8 GB de VRAM com modelos de 3B a 8B quantizados. */
const MAX_CONTEXT = 16_384
const DEFAULT_OUTPUT_TOKENS = 1024

/**
 * Tamanho de contexto para a chamada. O Ollama usa um padrão pequeno e corta o
 * começo do prompt em silêncio quando ele não cabe, então pedimos o suficiente
 * (prompt + resposta), arredondado para cima em blocos de 2048.
 */
export function contextSizeFor(prompt: string, options: GenerateOptions = {}): number {
  const inputTokens = Math.ceil(((options.system?.length ?? 0) + prompt.length) / CHARS_PER_TOKEN)
  const needed = inputTokens + (options.maxOutputTokens ?? DEFAULT_OUTPUT_TOKENS)
  const rounded = Math.ceil(needed / 2048) * 2048
  return Math.min(MAX_CONTEXT, Math.max(MIN_CONTEXT, rounded))
}

/** Modelo local via Ollama: nada sai da máquina. */
export class OllamaClient implements LLMClient {
  readonly name = 'Ollama'

  constructor(
    private readonly baseUrl: string,
    readonly model: string,
    private readonly timeoutMs = 180_000
  ) {}

  private get root(): string {
    return this.baseUrl.replace(/\/$/, '')
  }

  async generateJson(prompt: string, options: GenerateOptions = {}): Promise<string> {
    const messages = [
      ...(options.system ? [{ role: 'system', content: options.system }] : []),
      { role: 'user', content: prompt }
    ]
    let response: Response
    try {
      response = await fetch(`${this.root}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          format: options.jsonSchema ?? 'json',
          // Mantém o modelo na memória entre lotes: recarregar custa segundos a cada chamada.
          keep_alive: '10m',
          options: {
            temperature: options.temperature ?? 0,
            num_ctx: contextSizeFor(prompt, options),
            num_predict: options.maxOutputTokens ?? DEFAULT_OUTPUT_TOKENS
          },
          messages
        }),
        signal: AbortSignal.timeout(this.timeoutMs)
      })
    } catch (error) {
      throw this.connectionError(error)
    }
    if (response.status === 404) {
      throw new AiUnavailableError(
        `O modelo "${this.model}" não está instalado no Ollama. Rode "ollama pull ${this.model}" e tente de novo.`
      )
    }
    if (!response.ok) throw await httpError(response, this.model)
    return responseSchema.parse(await response.json()).message.content
  }

  /** Modelos instalados no Ollama (nomes completos, ex.: "llama3.2:latest"). */
  async listModels(): Promise<string[]> {
    let response: Response
    try {
      response = await fetch(`${this.root}/api/tags`, { signal: AbortSignal.timeout(5_000) })
    } catch (error) {
      throw this.connectionError(error)
    }
    if (!response.ok) throw await httpError(response, this.model)
    const body = z.object({ models: z.array(z.object({ name: z.string() })) }).parse(await response.json())
    return body.models.map((m) => m.name)
  }

  private connectionError(error: unknown): Error {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return new AiUnavailableError(
        `O Ollama demorou demais para responder (modelo "${this.model}"). Um modelo menor ou um lote menor costuma resolver.`
      )
    }
    return new AiUnavailableError(`Não consegui falar com o Ollama em ${this.root}. Ele está aberto?`)
  }
}

/** "llama3.2" bate com "llama3.2:latest"; "qwen2.5:7b" só com ele mesmo. */
export function isModelInstalled(model: string, installed: string[]): boolean {
  const wanted = model.includes(':') ? model : `${model}:latest`
  return installed.some((name) => name === model || name === wanted)
}
