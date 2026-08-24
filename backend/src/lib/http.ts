import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string) { super(message) }
}
export function notFound(_: Request, res: Response) { res.status(404).json({ message: 'Rota não encontrada.' }) }
export function errorHandler(error: unknown, _: Request, res: Response, __: NextFunction) {
  if (error instanceof ZodError) return res.status(422).json({ message: 'Dados inválidos.', issues: error.issues.map((issue) => ({ path: issue.path, message: issue.message })) })
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message, ...(error.code ? { error: error.code } : {}) })
  if (error instanceof Error && /Authentication failed against database|Can't reach database server/i.test(error.message)) {
    console.error('Banco de dados indisponível:', error.message)
    return res.status(503).json({ message: 'Não foi possível conectar ao banco de dados local.' })
  }
  console.error(error)
  return res.status(500).json({ message: 'Erro interno do servidor.' })
}
