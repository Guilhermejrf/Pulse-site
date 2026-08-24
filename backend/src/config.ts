import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_ORIGIN: z.string().min(1).default('http://localhost:4173'),
  PUBLIC_WEB_URL: z.string().url().default('http://localhost:4173'),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhd]$/).default('8h'),
  TRUST_PROXY: z.enum(['true', 'false']).default('false'),
  ENABLE_API_DOCS: z.enum(['true', 'false']).default('true'),
})

export const env = schema.parse(process.env)
