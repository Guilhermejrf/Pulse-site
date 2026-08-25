import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { z } from 'zod'

const bootstrapEnvironment = z.object({
  ADMIN_BOOTSTRAP_ENABLED: z.literal('true'),
  ADMIN_BOOTSTRAP_EMAIL: z.string().email(),
  ADMIN_BOOTSTRAP_NAME: z.string().trim().min(2).max(120),
  ADMIN_BOOTSTRAP_PASSWORD: z.string()
    .min(14)
    .max(128)
    .regex(/[a-z]/, 'A senha precisa conter uma letra minúscula.')
    .regex(/[A-Z]/, 'A senha precisa conter uma letra maiúscula.')
    .regex(/[0-9]/, 'A senha precisa conter um número.')
    .regex(/[^A-Za-z0-9]/, 'A senha precisa conter um símbolo.')
    .regex(/^\S+$/, 'A senha não pode conter espaços.'),
})

const prisma = new PrismaClient()

async function main() {
  if (process.env.ADMIN_BOOTSTRAP_ENABLED !== 'true') {
    console.log('Bootstrap do administrador desativado; nenhuma alteração aplicada.')
    return
  }

  const input = bootstrapEnvironment.parse(process.env)
  const email = input.ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase()

  await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email } })
    if (existing) {
      if (existing.role !== 'ADMIN') {
        throw new Error('O e-mail informado já pertence a um usuário que não é administrador.')
      }
      console.log('Administrador inicial já existe; nenhuma credencial foi alterada.')
      return
    }

    const activeAdmin = await tx.user.findFirst({
      where: { role: 'ADMIN', status: 'ACTIVE' },
      select: { id: true },
    })
    if (activeAdmin) {
      throw new Error('Já existe um administrador ativo; o bootstrap não criou uma segunda conta.')
    }

    const passwordHash = await bcrypt.hash(input.ADMIN_BOOTSTRAP_PASSWORD, 12)
    await tx.user.create({
      data: {
        name: input.ADMIN_BOOTSTRAP_NAME,
        email,
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    })
    console.log('Administrador inicial criado com segurança. Remova agora as variáveis de bootstrap.')
  }, { isolationLevel: 'Serializable' })
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Falha desconhecida.'
    console.error(`Não foi possível criar o administrador inicial: ${message}`)
    process.exitCode = 1
  })
  .finally(async () => prisma.$disconnect())
