import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import swaggerUi from 'swagger-ui-express'
import { env } from './config.js'
import { errorHandler, HttpError, notFound, requestContext } from './lib/http.js'
import { prisma } from './lib/prisma.js'
import { authRouter } from './routes/auth.routes.js'
import { publicRouter } from './routes/public.routes.js'
import { meRouter } from './routes/me.routes.js'
import { adminRouter } from './routes/admin.routes.js'
import { openapi } from './docs/openapi.js'

const allowedOrigins = env.FRONTEND_ORIGIN.split(',').map((value) => value.trim())
export const app = express()
if (env.TRUST_PROXY === 'true') app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(requestContext)
app.use((_, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  if (env.TRUST_PROXY === 'true') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  next()
})
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.includes(origin)) return callback(null, true); return callback(new HttpError(403, 'Origem não permitida.', 'CORS_ORIGIN_DENIED')) }, credentials: false }))
app.use(express.json({ limit: '32kb' }))
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }))
app.get('/health', async (_, res) => { try { await prisma.$queryRaw`SELECT 1`; res.json({ status: 'ok', database: 'connected' }) } catch { res.status(503).json({ status: 'degraded', database: 'unavailable' }) } })
if (env.ENABLE_API_DOCS === 'true') app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, { explorer: true }))
app.post('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }))
app.use('/api/auth', authRouter)
app.use('/api/public', publicRouter)
app.use('/api/me', meRouter)
app.use('/api/admin', adminRouter)
app.use(notFound)
app.use(errorHandler)
