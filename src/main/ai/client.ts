export interface GenerateOptions {
  /** Instruções fixas (papel, regras). Vão separadas do conteúdo, o que ajuda modelos pequenos a obedecer. */
  system?: string
  /** Usado como "structured output" quando o provedor suporta. */
  jsonSchema?: object
  /** 0 = determinístico (categorização); um pouco mais para texto (conselhos). */
  temperature?: number
  /** Teto de tokens da resposta. Também entra na conta do tamanho de contexto no Ollama. */
  maxOutputTokens?: number
}

/**
 * Camada mais baixa da IA: manda um prompt e recebe texto JSON.
 * Gemini e Ollama implementam isto; categorização e conselhos
 * são construídos em cima, sem repetir código HTTP.
 */
export interface LLMClient {
  readonly name: string
  readonly model: string
  generateJson(prompt: string, options?: GenerateOptions): Promise<string>
}
