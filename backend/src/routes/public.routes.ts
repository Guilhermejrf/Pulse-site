import { Router } from 'express'
import { publicPulseCard } from '../services/public-card.service.js'
export const publicRouter = Router()
publicRouter.get('/pulse/:identifier', async (req, res, next) => { try { res.json(await publicPulseCard(req.params.identifier)) } catch (error) { next(error) } })
