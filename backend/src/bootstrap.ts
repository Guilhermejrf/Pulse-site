import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { prisma } from './lib/prisma.js'

const MIN_PASSWORD_LENGTH = 16

function normalizedEmail(value: string) {
  return value.trim().toLowerCase()
}

export async function bootstrapInitialUsers() {
  const emailInput = process.env.ADMIN_BOOTSTRAP_EMAIL
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || 'Administrador PULSE'

  if (emailInput || password) {
    if (!emailInput || !password) {
      throw new Error('ADMIN_BOOTSTRAP_EMAIL e ADMIN_BOOTSTRAP_PASSWORD devem ser informados juntos.')
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`ADMIN_BOOTSTRAP_PASSWORD deve possuir ao menos ${MIN_PASSWORD_LENGTH} caracteres.`)
    }

    const existingAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } })
    if (!existingAdmin) {
      const email = normalizedEmail(emailInput)
      const existingEmail = await prisma.user.findUnique({ where: { email }, select: { id: true } })
      if (existingEmail) throw new Error('O e-mail de bootstrap já pertence a outro usuário.')

      await prisma.user.create({
        data: {
          name,
          email,
          passwordHash: await bcrypt.hash(password, 12),
          role: 'ADMIN',
          status: 'ACTIVE',
        },
      })
      console.log('Administrador inicial criado com segurança.')
    }
  }

  if (process.env.BOOTSTRAP_DEMO_DONOR === 'true') {
    const donorCode = 'DEMO-001'
    const existingProfile = await prisma.donorProfile.findUnique({ where: { donorCode }, select: { id: true } })
    if (!existingProfile) {
      const passwordHash = await bcrypt.hash(randomBytes(32).toString('base64url'), 12)
      await prisma.user.create({
        data: {
          name: 'Doador de Teste',
          email: 'doador.teste@pulse.local',
          passwordHash,
          role: 'DONOR',
          status: 'ACTIVE',
          donorProfile: { create: { donorCode } },
        },
      })
      console.log('Doador de teste criado.')
    }
  }
}
