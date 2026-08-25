import { Router } from 'express'
import { publicPulseCard } from '../services/public-card.service.js'
export const publicRouter = Router()
publicRouter.get('/pulse/:token', async (req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Expires: '0',
    Pragma: 'no-cache',
  })
  try { res.json(await publicPulseCard(req.params.token)) } catch (error) { next(error) }
})
