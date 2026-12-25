import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { GenerateOptions, LLMClient } from './client'
import { AiFormatError } from './errors'
import { extractJson, generateStructured } from './structured'

function scripted(answers: string[]) {
  const prompts: string[] = []
  const options: (GenerateOptions | undefined)[] = []
  const client: LLMClient = {
    name: 'fake',
    model: 'm',
    async generateJson(prompt, opts) {
      prompts.push(prompt)
      options.push(opts)
      return answers.shift() ?? ''
    }
  }
  return { client, prompts, options }
}

const schema = z.object({ value: z.number() })

describe('extractJson', () => {
  it('tira cercas de código e texto em volta', () => {
    expect(extractJson('```json\n{"value":1}\n```')).toBe('{"value":1}')
    expect(extractJson('Claro! Aqui está: {"value":2} Espero ter ajudado.')).toBe('{"value":2}')
    expect(extractJson('{"value":3}')).toBe('{"value":3}')
  })
})

describe('generateStructured', () => {
  it('aceita a primeira resposta válida e repassa as opções', async () => {
    const { client, prompts, options } = scripted(['{"value":1}'])
    const result = await generateStructured(client, { prompt: 'p', schema, system: 'sys', temperature: 0 })
    expect(result).toEqual({ value: 1 })
    expect(prompts).toHaveLength(1)
    expect(options[0]).toMatchObject({ system: 'sys', temperature: 0 })
  })

  it('pede de novo dizendo o que estava errado', async () => {
    const { client, prompts } = scripted(['{"value":"um"}', '{"value":1}'])
    const result = await generateStructured(client, { prompt: 'p', schema })
    expect(result).toEqual({ value: 1 })
    expect(prompts).toHaveLength(2)
    expect(prompts[1]).toContain('Sua resposta anterior foi recusada')
    expect(prompts[1]).toContain('value')
  })

  it('JSON quebrado duas vezes vira AiFormatError', async () => {
    const { client } = scripted(['nada disso', 'de novo não'])
    await expect(generateStructured(client, { prompt: 'p', schema })).rejects.toBeInstanceOf(AiFormatError)
  })

  it('erro de conexão sobe na hora, sem nova tentativa', async () => {
    let calls = 0
    const client: LLMClient = {
      name: 'off',
      model: 'm',
      async generateJson() {
        calls++
        throw new Error('offline')
      }
    }
    await expect(generateStructured(client, { prompt: 'p', schema })).rejects.toThrow('offline')
    expect(calls).toBe(1)
  })
})
