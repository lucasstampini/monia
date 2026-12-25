import { z } from 'zod'
import type { GenerateOptions, LLMClient } from './client'
import { AiUnavailableError } from './errors'
import { fetchWithRetry, httpError } from './http'

const responseSchema = z.object({
  candidates: z
    .array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string() })) }) }))
    .min(1)
})

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models'

/** Gemini (Google AI Studio). Só recebe payloads já anonimizados. */
export class GeminiClient implements LLMClient {
  readonly name = 'Gemini'

  constructor(
    private readonly apiKey: string,
    readonly model: string
  ) {}

  async generateJson(prompt: string, options: GenerateOptions = {}): Promise<string> {
    const url = `${BASE}/${encodeURIComponent(this.model)}:generateContent`
    const response = await this.request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        ...(options.system ? { systemInstruction: { parts: [{ text: options.system }] } } : {}),
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: options.temperature ?? 0,
          ...(options.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens } : {})
        }
      }),
      timeoutMs: 60_000
    })
    const body = responseSchema.parse(await response.json())
    return body.candidates[0]!.content.parts.map((p) => p.text).join('')
  }

  /** Confere chave e modelo sem gerar nada (consulta só os metadados do modelo). */
  async checkModel(): Promise<void> {
    await this.request(`${BASE}/${encodeURIComponent(this.model)}`, {
      method: 'GET',
      headers: { 'x-goog-api-key': this.apiKey },
      timeoutMs: 10_000
    })
  }

  private async request(url: string, init: RequestInit & { timeoutMs: number }): Promise<Response> {
    let response: Response
    try {
      response = await fetchWithRetry(url, init)
    } catch {
      throw new AiUnavailableError('Não consegui falar com o Gemini. Confira a sua internet.')
    }
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      const error = await httpError(response, this.model)
      if (/api key|API_KEY|permission/i.test(error.message)) {
        throw new AiUnavailableError('A chave do Gemini foi recusada. Confira a chave em Configurações.')
      }
      throw error
    }
    if (response.status === 404) {
      throw new AiUnavailableError(`O modelo "${this.model}" não existe no Gemini. Confira o nome em Configurações.`)
    }
    if (!response.ok) throw await httpError(response, this.model)
    return response
  }
}
