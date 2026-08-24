import type { Prisma, Role } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { HttpError } from '../lib/http.js'
import { env } from '../config.js'

const userSelect = { id: true, name: true } as const
const uidValue = (uid: string) => uid.trim().toUpperCase()
const publicUrl = (identifier: string) => `${env.PUBLIC_WEB_URL.replace(/\/$/, '')}/p/${identifier}`
async function nextIdentifier(tx: Prisma.TransactionClient) {
  const count = await tx.nfcCard.count()
  return `PULSE-${String(count + 1).padStart(3, '0')}`
}

export async function lookupTag(uid: string) {
  const normalized = uidValue(uid)
  const card = await prisma.nfcCard.findUnique({ where: { uid: normalized }, include: { user: { select: userSelect } } })
  return card ? { registered: true, tagId: card.publicIdentifier, uid: card.uid, status: card.status, user: card.user } : { registered: false, uid: normalized }
}
export async function registerTag(input: { uid: string; userId: string }, operatorId: string) {
  const uid = uidValue(input.uid)
  return prisma.$transaction(async (tx) => {
    const existing = await tx.nfcCard.findUnique({ where: { uid } })
    if (existing) throw new HttpError(409, 'Esta tag NFC já está cadastrada.', 'TAG_ALREADY_REGISTERED')
    const user = await tx.user.findUnique({ where: { id: input.userId }, include: { donorProfile: true } })
    if (!user || user.role !== 'DONOR') throw new HttpError(404, 'Doador não encontrado.')
    const identifier = await nextIdentifier(tx)
    const card = await tx.nfcCard.create({ data: { uid, userId: user.id, publicIdentifier: identifier, publicUrl: publicUrl(identifier), status: 'ACTIVE' } })
    await tx.nfcConfigurationLog.create({ data: { tagId: card.id, userId: user.id, operatorId, action: 'REGISTERED' } })
    return { tagId: card.publicIdentifier, uid: card.uid, publicUrl: card.publicUrl, status: card.status }
  })
}
export async function reconfigureTag(tagId: string, userId: string, operatorId: string) {
  return prisma.$transaction(async (tx) => {
    const [card, user] = await Promise.all([tx.nfcCard.findUnique({ where: { publicIdentifier: tagId } }), tx.user.findUnique({ where: { id: userId } })])
    if (!card) throw new HttpError(404, 'Pulseira não encontrada.')
    if (!user || user.role !== 'DONOR') throw new HttpError(404, 'Doador não encontrado.')
    const updated = await tx.nfcCard.update({ where: { id: card.id }, data: { userId, status: 'ACTIVE', publicUrl: publicUrl(card.publicIdentifier) } })
    await tx.nfcConfigurationLog.create({ data: { tagId: card.id, userId, operatorId, action: 'RECONFIGURED' } })
    return { tagId: updated.publicIdentifier, uid: updated.uid, publicUrl: updated.publicUrl, status: updated.status }
  })
}
export async function unlinkTag(tagId: string, operatorId: string) {
  return prisma.$transaction(async (tx) => {
    const card = await tx.nfcCard.findUnique({ where: { publicIdentifier: tagId } })
    if (!card) throw new HttpError(404, 'Pulseira não encontrada.')
    const updated = await tx.nfcCard.update({ where: { id: card.id }, data: { userId: null, status: 'UNLINKED' } })
    await tx.nfcConfigurationLog.create({ data: { tagId: card.id, userId: card.userId, operatorId, action: 'UNLINKED' } })
    return { tagId: updated.publicIdentifier, status: updated.status }
  })
}
export async function configurationLogs() { return prisma.nfcConfigurationLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { tag: { select: { publicIdentifier: true } }, operator: { select: userSelect } } }).then((logs) => logs.map((log) => ({ id: log.id, tagId: log.tag.publicIdentifier, action: log.action, operator: log.operator, createdAt: log.createdAt }))) }
export const operatorRoles: Role[] = ['ADMIN', 'HEMOPE_OPERATOR']
