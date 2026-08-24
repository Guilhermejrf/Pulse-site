import type { Server } from 'node:http'
import bcrypt from 'bcryptjs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

type JsonObject = Record<string, any>

describe.sequential('fluxo integrado Android → API → banco → página pública', () => {
  let server: Server
  let baseUrl: string
  let prisma: (typeof import('../src/lib/prisma.js'))['prisma']
  let adminToken = ''
  let operatorToken = ''
  let adminId = ''
  let donorOneId = ''
  let donorTwoId = ''
  let linkedTagId = ''
  let publicToken = ''

  async function request(path: string, options: { method?: string; token?: string; body?: unknown } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
    const body = response.status === 204 ? null : await response.json() as JsonObject
    return { response, body }
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = 'e2e-secret-with-more-than-32-characters'
    process.env.PUBLIC_WEB_URL = 'http://localhost:4173'
    process.env.FRONTEND_ORIGIN = 'http://localhost:4173'
    process.env.TRUST_PROXY = 'false'

    const modules = await Promise.all([import('../src/app.js'), import('../src/lib/prisma.js')])
    prisma = modules[1].prisma
    server = modules[0].app.listen(0, '127.0.0.1')
    await new Promise<void>((resolve) => server.once('listening', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Servidor de teste não iniciou.')
    baseUrl = `http://127.0.0.1:${address.port}`

    await prisma.campaignParticipant.deleteMany()
    await prisma.userAchievement.deleteMany()
    await prisma.donation.deleteMany()
    await prisma.nfcReconfigurationRequest.deleteMany()
    await prisma.nfcConfigurationLog.deleteMany()
    await prisma.nfcCard.deleteMany()
    await prisma.donorProfile.deleteMany()
    await prisma.campaign.deleteMany()
    await prisma.achievement.deleteMany()
    await prisma.user.deleteMany()
    await prisma.$executeRawUnsafe(`SELECT setval('nfc_card_code_seq', 1, false)`)

    const passwordHash = await bcrypt.hash('Pulse123!', 10)
    const [admin, _operator, donorOne, donorTwo] = await Promise.all([
      prisma.user.create({ data: { name: 'Admin PULSE', email: 'admin-e2e@pulse.local', passwordHash, role: 'ADMIN' } }),
      prisma.user.create({ data: { name: 'Operador NFC', email: 'operator-e2e@pulse.local', passwordHash, role: 'HEMOPE_OPERATOR' } }),
      prisma.user.create({ data: { name: 'Lucas Miguel', email: 'lucas-e2e@pulse.local', passwordHash, role: 'DONOR', donorProfile: { create: { donorCode: 'USR-123', bloodType: 'O+', bloodTypePublic: false } } } }),
      prisma.user.create({ data: { name: 'Maria Silva', email: 'maria-e2e@pulse.local', passwordHash, role: 'DONOR', donorProfile: { create: { donorCode: 'USR-124' } } } }),
    ])
    adminId = admin.id
    donorOneId = donorOne.id
    donorTwoId = donorTwo.id
  })

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    await prisma.$disconnect()
  })

  it('autentica operador no contrato esperado pelo Android', async () => {
    const admin = await request('/api/auth/login', { method: 'POST', body: { email: 'admin-e2e@pulse.local', password: 'Pulse123!' } })
    expect(admin.response.status).toBe(200)
    expect(admin.body.operator).toMatchObject({ id: adminId, name: 'Admin PULSE', email: 'admin-e2e@pulse.local', canReconfigure: true })
    expect(admin.body.password).toBeUndefined()
    adminToken = admin.body.token

    const operator = await request('/api/auth/login', { method: 'POST', body: { email: 'operator-e2e@pulse.local', password: 'Pulse123!' } })
    expect(operator.response.status).toBe(200)
    expect(operator.body.operator.canReconfigure).toBe(false)
    operatorToken = operator.body.token

    const me = await request('/api/auth/me', { token: adminToken })
    expect(me.body).toMatchObject({ email: 'admin-e2e@pulse.local', canReconfigure: true })
  })

  it('protege rotas administrativas e devolve erro estruturado', async () => {
    const result = await request('/api/admin/donors?q=lucas')
    expect(result.response.status).toBe(401)
    expect(result.body).toMatchObject({ code: 'UNAUTHORIZED', message: expect.any(String), requestId: expect.any(String) })
  })

  it('busca apenas dados mínimos do doador', async () => {
    const result = await request('/api/admin/donors?q=USR-123', { token: adminToken })
    expect(result.response.status).toBe(200)
    expect(result.body.items).toEqual([{ id: donorOneId, name: 'Lucas Miguel', identifier: 'USR-123' }])
    expect(JSON.stringify(result.body)).not.toContain('lucas-e2e@pulse.local')
    expect(JSON.stringify(result.body)).not.toContain('passwordHash')
  })

  it('normaliza UID, vincula como pendente e só publica depois do write', async () => {
    const lookup = await request('/api/admin/nfc/tags/04:a1-b2-c3-d4', { token: adminToken })
    expect(lookup.body).toMatchObject({ registered: false, uid: '04A1B2C3D4', status: 'unregistered' })

    const link = await request('/api/admin/nfc/tags', { method: 'POST', token: adminToken, body: { uid: '04:A1:B2:C3:D4', userId: donorOneId } })
    expect(link.response.status).toBe(201)
    expect(link.body).toMatchObject({ uid: '04A1B2C3D4', status: 'pending_write', user: { id: donorOneId, name: 'Lucas Miguel', identifier: 'USR-123' } })
    linkedTagId = link.body.tagId
    publicToken = new URL(link.body.publicUrl).pathname.split('/').pop()!
    expect(publicToken).not.toBe(linkedTagId)

    const beforeWrite = await request(`/api/public/pulse/${publicToken}`)
    expect(beforeWrite.response.status).toBe(410)

    const write = await request(`/api/admin/nfc/tags/${linkedTagId}/write`, { method: 'POST', token: adminToken })
    expect(write.response.status).toBe(200)
    expect(write.body).toMatchObject({ registered: true, tagId: linkedTagId, status: 'active', user: { id: donorOneId } })

    const publicCard = await request(`/api/public/pulse/${publicToken}`)
    expect(publicCard.response.status).toBe(200)
    expect(publicCard.body).toMatchObject({ identifier: linkedTagId, status: 'ACTIVE', donor: { name: 'Lucas Miguel', donorCode: 'USR-123' } })
    const serialized = JSON.stringify(publicCard.body)
    expect(serialized).not.toContain('lucas-e2e@pulse.local')
    expect(serialized).not.toContain('password')
    expect(serialized).not.toContain('O+')
  })

  it('exige ADMIN para reconfigurar e volta a exigir gravação', async () => {
    const forbidden = await request(`/api/admin/nfc/tags/${linkedTagId}/reconfigure`, { method: 'POST', token: operatorToken, body: { userId: donorTwoId } })
    expect(forbidden.response.status).toBe(403)

    const reconfigured = await request(`/api/admin/nfc/tags/${linkedTagId}/reconfigure`, { method: 'POST', token: adminToken, body: { userId: donorTwoId } })
    expect(reconfigured.response.status).toBe(200)
    expect(reconfigured.body).toMatchObject({ tagId: linkedTagId, status: 'pending_reconfiguration', user: { id: donorTwoId } })
    expect((await request(`/api/public/pulse/${publicToken}`)).response.status).toBe(410)

    const write = await request(`/api/admin/nfc/tags/${linkedTagId}/write`, { method: 'POST', token: adminToken })
    expect(write.body).toMatchObject({ status: 'active', user: { id: donorTwoId, name: 'Maria Silva' } })
  })

  it('entrega histórico no formato consumido pelo Android', async () => {
    const history = await request('/api/admin/nfc/configurations', { token: adminToken })
    expect(history.response.status).toBe(200)
    expect(history.body.items[0]).toMatchObject({ tagId: linkedTagId, donorName: 'Maria Silva', operatorName: 'Admin PULSE', status: 'active', uid: '04A1B2C3D4' })
  })

  it('resolve concorrência sem criar dois vínculos para o mesmo doador', async () => {
    const passwordHash = await bcrypt.hash('Pulse123!', 10)
    const donor = await prisma.user.create({ data: { name: 'Doador Concorrente', email: 'race-e2e@pulse.local', passwordHash, role: 'DONOR', donorProfile: { create: { donorCode: 'USR-RACE' } } } })
    const results = await Promise.all([
      request('/api/admin/nfc/tags', { method: 'POST', token: adminToken, body: { uid: '0411111111', userId: donor.id } }),
      request('/api/admin/nfc/tags', { method: 'POST', token: adminToken, body: { uid: '0422222222', userId: donor.id } }),
    ])
    expect(results.map((item) => item.response.status).sort()).toEqual([201, 409])
  })

  it('responde 423 para pulseira bloqueada', async () => {
    await prisma.nfcCard.create({ data: { uid: '04BBBBBBBB', publicIdentifier: 'PULSE-BLOCKED', publicToken: 'blocked-public-token', publicUrl: 'http://localhost:4173/p/blocked-public-token', status: 'BLOCKED', configuredById: adminId } })
    const result = await request('/api/admin/nfc/tags/PULSE-BLOCKED/write', { method: 'POST', token: adminToken })
    expect(result.response.status).toBe(423)
    expect(result.body.code).toBe('TAG_BLOCKED')
  })

  it('desvincula sem apagar o histórico e invalida a página pública', async () => {
    const result = await request(`/api/admin/nfc/tags/${linkedTagId}/unlink`, { method: 'POST', token: adminToken })
    expect(result.response.status).toBe(204)
    expect((await request(`/api/public/pulse/${publicToken}`)).response.status).toBe(410)
    const logCount = await prisma.nfcConfigurationLog.count({ where: { tag: { publicIdentifier: linkedTagId } } })
    expect(logCount).toBeGreaterThanOrEqual(5)
  })
})
