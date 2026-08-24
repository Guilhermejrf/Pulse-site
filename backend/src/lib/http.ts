import type { NextFunction, Request, Response } from 'express'
import { randomUUID } from 'node:crypto'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string) { super(message) }
}
export interface RequestWithId extends Request { requestId?: string }
export function requestContext(req: RequestWithId, res: Response, next: NextFunction) {
  const incoming = req.header('x-request-id')?.trim()
  req.requestId = incoming && /^[A-Za-z0-9._-]{8,100}$/.test(incoming) ? incoming : randomUUID()
  res.setHeader('X-Request-Id', req.requestId)
  next()
}
export function notFound(req: RequestWithId, res: Response) { res.status(404).json({ code: 'ROUTE_NOT_FOUND', message: 'Rota não encontrada.', requestId: req.requestId }) }
export function errorHandler(error: unknown, req: RequestWithId, res: Response, __: NextFunction) {
  if (error instanceof ZodError) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Dados inválidos.', requestId: req.requestId })
  if (error instanceof HttpError) return res.status(error.status).json({ code: error.code ?? 'REQUEST_FAILED', message: error.message, requestId: req.requestId })
  if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ code: 'MALFORMED_JSON', message: 'O corpo JSON é inválido.', requestId: req.requestId })
  if (typeof error === 'object' && error && 'status' in error && error.status === 413) return res.status(413).json({ code: 'PAYLOAD_TOO_LARGE', message: 'O corpo da requisição é muito grande.', requestId: req.requestId })
  if (error instanceof Error && /Authentication failed against database|Can't reach database server/i.test(error.message)) {
    console.error(`[${req.requestId}] Banco de dados indisponível.`)
    return res.status(503).json({ code: 'DATABASE_UNAVAILABLE', message: 'O serviço PULSE está temporariamente indisponível.', requestId: req.requestId })
  }
  console.error(`[${req.requestId}] Erro interno não tratado.`, error instanceof Error ? error.name : 'UnknownError')
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.', requestId: req.requestId })
}
