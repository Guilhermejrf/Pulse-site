import { Router } from 'express'
import { z } from 'zod'
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js'
import { adminDonations, registerDonation } from '../services/donation.service.js'
import { configurationLogs, lookupTag, registerTag, reconfigureTag, unlinkTag } from '../services/nfc.service.js'
import { HttpError } from '../lib/http.js'

export const adminRouter = Router()
const tagSchema = z.object({ uid: z.string().min(4).max(128), userId: z.string().min(1) })
const reconfigureSchema = z.object({ userId: z.string().min(1) })
const donationSchema = z.object({ nfcUid: z.string().min(4).max(128), donationType: z.enum(['WHOLE_BLOOD', 'PLATELETS', 'PLASMA']) })
adminRouter.use(authenticate)
adminRouter.get('/nfc/tags/:uid', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (req, res, next) => { try { res.json(await lookupTag(String(req.params.uid))) } catch (error) { next(error) } })
adminRouter.post('/nfc/tags', authorize('ADMIN'), async (req: AuthenticatedRequest, res, next) => { try { res.status(201).json(await registerTag(tagSchema.parse(req.body), req.auth!.userId)) } catch (error) { next(error) } })
adminRouter.post('/nfc/tags/:tagId/reconfigure', authorize('ADMIN'), async (req: AuthenticatedRequest, res, next) => { try { res.json(await reconfigureTag(String(req.params.tagId), reconfigureSchema.parse(req.body).userId, req.auth!.userId)) } catch (error) { next(error) } })
adminRouter.post('/nfc/tags/:tagId/unlink', authorize('ADMIN'), async (req: AuthenticatedRequest, res, next) => { try { res.json(await unlinkTag(String(req.params.tagId), req.auth!.userId)) } catch (error) { next(error) } })
adminRouter.get('/nfc/configurations', authorize('ADMIN'), async (_, res, next) => { try { res.json(await configurationLogs()) } catch (error) { next(error) } })
adminRouter.post('/donations', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (req: AuthenticatedRequest, res, next) => { try { const key = req.header('idempotency-key'); if (!key || key.length < 8) throw new HttpError(400, 'O cabeçalho Idempotency-Key é obrigatório.'); res.status(201).json(await registerDonation({ ...donationSchema.parse(req.body), idempotencyKey: key }, req.auth!.userId)) } catch (error) { next(error) } })
adminRouter.get('/donations', authorize('ADMIN', 'HEMOPE_OPERATOR'), async (_, res, next) => { try { res.json(await adminDonations()) } catch (error) { next(error) } })
