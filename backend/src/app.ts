import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import swaggerUi from 'swagger-ui-express'
import { env } from './config.js'
import { errorHandler, notFound } from './lib/http.js'
import { authRouter } from './routes/auth.routes.js'
import { publicRouter } from './routes/public.routes.js'
import { meRouter } from './routes/me.routes.js'
import { adminRouter } from './routes/admin.routes.js'
import { openapi } from './docs/openapi.js'

const allowedOrigins = env.FRONTEND_ORIGIN.split(',').map((value) => value.trim())
export const app = express()
app.disable('x-powered-by')
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.includes(origin)) return callback(null, true); return callback(new Error('Origem não permitida pelo CORS.')) }, credentials: false }))
app.use(express.json({ limit: '32kb' }))
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }))
app.get('/health', (_, res) => res.json({ status: 'ok' }))
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, { explorer: true }))
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }), authRouter)
app.use('/api/public', publicRouter)
app.use('/api/me', meRouter)
app.use('/api/admin', adminRouter)
app.use(notFound)
app.use(errorHandler)
