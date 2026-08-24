import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { env } from '../config.js'
import { HttpError } from '../lib/http.js'
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.js'
import { donorSummary } from '../services/donor.service.js'

const credentials = z.object({ email: z.string().email(), password: z.string().min(8).max(128) })
export const authRouter = Router()
authRouter.post('/login', async (req, res, next) => { try {
  const { email, password } = credentials.parse(req.body)
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
  if (!user || user.status !== 'ACTIVE' || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'E-mail ou senha inválidos.', 'INVALID_CREDENTIALS')
  }
  const token = jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })
  if (user.role === 'DONOR') {
    const profile = await donorSummary(user.id)
    return res.json({ token, user: { ...profile, role: user.role } })
  }
  const operator = {
    id: user.id,
    name: user.name,
    email: user.email,
    canReconfigure: user.role === 'ADMIN',
  }
  return res.json({ token, operator, user: { ...operator, role: user.role } })
} catch (error) { next(error) } })
authRouter.get('/me', authenticate, async (req: AuthenticatedRequest, res, next) => { try {
  const auth = req.auth!
  if (auth.role === 'DONOR') return res.json({ ...(await donorSummary(auth.userId)), role: auth.role })
  const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { id: true, name: true, email: true, role: true } })
  if (!user) throw new HttpError(401, 'Sessão inválida.', 'UNAUTHORIZED')
  return res.json({ id: user.id, name: user.name, email: user.email, canReconfigure: user.role === 'ADMIN' })
} catch (error) { next(error) } })
authRouter.post('/logout', authenticate, (_, res) => res.status(204).send())
