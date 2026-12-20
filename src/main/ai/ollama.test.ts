import { afterEach, describe, expect, it, vi } from 'vitest'
import { AiUnavailableError } from './errors'
import { contextSizeFor, isModelInstalled, OllamaClient } from './ollama'

afterEach(() => vi.unstubAllGlobals())

describe('contextSizeFor', () => {
  it('nunca fica abaixo de 4096 nem acima de 16384', () => {
    expect(contextSizeFor('curto')).toBe(4096)
    expect(contextSizeFor('x'.repeat(200_000))).toBe(16_384)
  })

  it('cresce com o prompt, o sistema e a resposta esperada', () => {
    const size = contextSizeFor('x'.repeat(15_000), { system: 'y'.repeat(3_000), maxOutputTokens: 1500 })
    // (18000 / 3) + 1500 = 7500 -> arredonda para 8192
    expect(size).toBe(8192)
  })
})

describe('OllamaClient', () => {
  it('manda o sistema separado, o contexto e mantém o modelo carregado', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ message: { content: '{"ok":true}' } })))
    vi.stubGlobal('fetch', fetchMock)
    const client = new OllamaClient('http://localhost:11434/', 'qwen2.5:7b')
    const answer = await client.generateJson('conteúdo', { system: 'regras', temperature: 0.3, maxOutputTokens: 500 })
    expect(answer).toBe('{"ok":true}')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://localhost:11434/api/chat')
    const body = JSON.parse(String(init.body))
    expect(body.messages).toEqual([
      { role: 'system', content: 'regras' },
      { role: 'user', content: 'conteúdo' }
    ])
    expect(body.keep_alive).toBe('10m')
    expect(body.options).toEqual({ temperature: 0.3, num_ctx: 4096, num_predict: 500 })
  })

  it('modelo não instalado vira mensagem com o comando para baixar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"model not found"}', { status: 404 })))
    const promise = new OllamaClient('http://localhost:11434', 'qwen2.5:7b').generateJson('p')
    await expect(promise).rejects.toBeInstanceOf(AiUnavailableError)
    await expect(new OllamaClient('http://localhost:11434', 'qwen2.5:7b').generateJson('p')).rejects.toThrow(
      'ollama pull qwen2.5:7b'
    )
  })

  it('Ollama fechado vira mensagem clara', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))))
    await expect(new OllamaClient('http://localhost:11434', 'llama3.2').generateJson('p')).rejects.toThrow(
      'Ele está aberto?'
    )
  })
})

describe('isModelInstalled', () => {
  it('nome sem tag casa com :latest', () => {
    expect(isModelInstalled('llama3.2', ['llama3.2:latest'])).toBe(true)
    expect(isModelInstalled('llama3.2', ['llama3.2:1b'])).toBe(false)
    expect(isModelInstalled('qwen2.5:7b', ['qwen2.5:7b', 'llama3.2:latest'])).toBe(true)
  })
})
