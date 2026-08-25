import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js'
import { adminDonations, registerDonation } from '../services/donation.service.js'
import {
  configurationLogs,
  confirmWrite,
  lookupTag,
  registerTag,
  reconfigureTag,
  searchDonors,
  unlinkTag,
} from '../services/nfc.service.js'
import { HttpError } from '../lib/http.js'

export const adminRouter = Router()
const tagSchema = z.object({ uid: z.string().min(4).max(128), userId: z.string().min(1).max(128) })
const reconfigureSchema = z.object({ userId: z.string().min(1).max(128) })
const searchSchema = z.object({ q: z.string().max(100).default('') })
const createDonorSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  donorCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,32}$/),
})
const donationSchema = z.object({
  nfcUid: z.string().min(4).max(128),
  donationType: z.enum(['WHOLE_BLOOD', 'PLATELETS', 'PLASMA']),
})

adminRouter.use(authenticate)

adminRouter.get('/donors', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (req, res, next) => {
  try {
    const { q } = searchSchema.parse(req.query)
    res.json(await searchDonors(q))
  } catch (error) { next(error) }
})

adminRouter.post('/donors', authorize('ADMIN'), async (req, res, next) => {
  try {
    const input = createDonorSchema.parse(req.body)
    const email = input.email.toLowerCase()
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { donorProfile: { is: { donorCode: input.donorCode } } }] },
      select: { id: true },
    })
    if (existing) throw new HttpError(409, 'Já existe um doador com este e-mail ou código.', 'DONOR_ALREADY_EXISTS')
    const donor = await prisma.user.create({
      data: {
        name: input.name,
        email,
        passwordHash: await bcrypt.hash(input.password, 12),
        role: 'DONOR',
        status: 'ACTIVE',
        donorProfile: { create: { donorCode: input.donorCode } },
      },
      include: { donorProfile: true },
    })
    res.status(201).json({ id: donor.id, name: donor.name, email: donor.email, identifier: donor.donorProfile!.donorCode })
  } catch (error) { next(error) }
})

adminRouter.get('/nfc/tags/:uid', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (req: AuthenticatedRequest, res, next) => {
  try { res.json(await lookupTag(String(req.params.uid), req.auth!.role)) } catch (error) { next(error) }
})

adminRouter.post('/nfc/tags', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await registerTag(tagSchema.parse(req.body), req.auth!.userId, req.requestId))
  } catch (error) { next(error) }
})

adminRouter.post('/nfc/tags/:tagId/write', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await confirmWrite(String(req.params.tagId), req.auth!.userId, req.auth!.role, req.requestId))
  } catch (error) { next(error) }
})

adminRouter.post('/nfc/tags/:tagId/reconfigure', authorize('ADMIN'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await reconfigureTag(String(req.params.tagId), reconfigureSchema.parse(req.body).userId, req.auth!.userId, req.requestId))
  } catch (error) { next(error) }
})

adminRouter.post('/nfc/tags/:tagId/unlink', authorize('ADMIN'), async (req: AuthenticatedRequest, res, next) => {
  try {
    await unlinkTag(String(req.params.tagId), req.auth!.userId, req.requestId)
    res.status(204).send()
  } catch (error) { next(error) }
})

adminRouter.get('/nfc/configurations', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (_, res, next) => {
  try { res.json(await configurationLogs()) } catch (error) { next(error) }
})

adminRouter.post('/donations', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const key = req.header('idempotency-key')
    if (!key || key.length < 8) throw new HttpError(400, 'O cabeçalho Idempotency-Key é obrigatório.', 'IDEMPOTENCY_KEY_REQUIRED')
    res.status(201).json(await registerDonation({ ...donationSchema.parse(req.body), idempotencyKey: key }, req.auth!.userId))
  } catch (error) { next(error) }
})

adminRouter.get('/donations', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (_, res, next) => {
  try { res.json(await adminDonations()) } catch (error) { next(error) }
})
