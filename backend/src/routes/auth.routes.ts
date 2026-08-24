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
authRouter.post('/login', async (req, res, next) => { try { const { email, password } = credentials.parse(req.body); const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } }); if (!user || user.status !== 'ACTIVE' || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'E-mail ou senha inválidos.'); const token = jwt.sign({ role: user.role }, env.JWT_SECRET, { subject: user.id, expiresIn: '8h' }); const profile = user.role === 'DONOR' ? await donorSummary(user.id) : { id: user.id, name: user.name }; res.json({ token, user: { ...profile, role: user.role } }) } catch (error) { next(error) } })
authRouter.get('/me', authenticate, async (req: AuthenticatedRequest, res, next) => { try { const user = req.auth!; res.json(user.role === 'DONOR' ? { ...(await donorSummary(user.userId)), role: user.role } : { id: user.userId, name: user.name, role: user.role }) } catch (error) { next(error) } })
authRouter.post('/logout', authenticate, (_, res) => res.status(204).send())
