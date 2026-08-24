import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:4173'),
  PUBLIC_WEB_URL: z.string().url().default('http://localhost:4173'),
})

export const env = schema.parse(process.env)
