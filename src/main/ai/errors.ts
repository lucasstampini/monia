/**
 * A IA respondeu, mas fora do formato pedido (JSON quebrado ou schema errado).
 * Vale tentar de novo ou com um lote menor.
 */
export class AiFormatError extends Error {
  override readonly name = 'AiFormatError'
}

/**
 * A IA nem chegou a responder: servidor desligado, modelo não instalado, chave inválida.
 * Tentar de novo na hora não resolve, então quem chama deve parar e mostrar a mensagem.
 */
export class AiUnavailableError extends Error {
  override readonly name = 'AiUnavailableError'
}
