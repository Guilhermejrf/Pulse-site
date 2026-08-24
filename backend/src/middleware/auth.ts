import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { Role } from '@prisma/client'
import { env } from '../config.js'
import { prisma } from '../lib/prisma.js'
import { HttpError } from '../lib/http.js'

export interface AuthenticatedRequest extends Request { auth?: { userId: string; role: Role; name: string } }
export async function authenticate(req: AuthenticatedRequest, _: Response, next: NextFunction) {
  try {
    const token = req.header('authorization')?.replace(/^Bearer\s+/i, '')
    if (!token) throw new HttpError(401, 'Autenticação necessária.')
    const payload = jwt.verify(token, env.JWT_SECRET)
    if (typeof payload === 'string' || !payload.sub) throw new HttpError(401, 'Token inválido.')
    const user = await prisma.user.findUnique({ where: { id: payload.sub } })
    if (!user || user.status !== 'ACTIVE') throw new HttpError(401, 'Sessão inválida.')
    req.auth = { userId: user.id, role: user.role, name: user.name }
    next()
  } catch (error) { next(error instanceof HttpError ? error : new HttpError(401, 'Token inválido.')) }
}
export function authorize(...roles: Role[]) {
  return (req: AuthenticatedRequest, _: Response, next: NextFunction) => req.auth && roles.includes(req.auth.role) ? next() : next(new HttpError(403, 'Você não possui permissão para realizar esta ação.'))
}
