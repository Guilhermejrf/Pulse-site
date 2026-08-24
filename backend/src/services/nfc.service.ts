import { randomBytes } from 'node:crypto'
import type { Prisma, Role } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { HttpError } from '../lib/http.js'
import { env } from '../config.js'

type Transaction = Prisma.TransactionClient
type DonorUser = Prisma.UserGetPayload<{ include: { donorProfile: true } }>
type CardWithRelations = Prisma.NfcCardGetPayload<{
  include: { user: { include: { donorProfile: true } }; configuredBy: true }
}>

const currentStatuses = ['PENDING_WRITE', 'ACTIVE', 'PENDING_RECONFIGURATION'] as const

export function normalizeUid(value: string) {
  const normalized = value.toUpperCase().replace(/[\s:-]/g, '')
  if (!/^[0-9A-F]+$/.test(normalized) || normalized.length < 8 || normalized.length > 32 || normalized.length % 2 !== 0) {
    throw new HttpError(400, 'O UID da pulseira é inválido.', 'INVALID_UID')
  }
  return normalized
}

function publicUrl(token: string) {
  return `${env.PUBLIC_WEB_URL.replace(/\/$/, '')}/p/${token}`
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(value).replace(',', '')
}

function donorDto(user: DonorUser) {
  return {
    id: user.id,
    name: user.name,
    identifier: user.donorProfile?.donorCode ?? user.id,
  }
}

function canReconfigure(role: Role, status: string) {
  return role === 'ADMIN' && status !== 'BLOCKED'
}

function tagDto(card: CardWithRelations, role: Role) {
  return {
    registered: true,
    tagId: card.publicIdentifier,
    uid: card.uid,
    user: card.user ? donorDto(card.user) : null,
    status: card.status.toLowerCase(),
    publicUrl: card.publicUrl,
    configuredAt: card.writtenAt ? formatDate(card.writtenAt) : null,
    configuredBy: card.configuredBy?.name ?? null,
    canReconfigure: canReconfigure(role, card.status),
  }
}

function linkDto(card: Pick<CardWithRelations, 'publicIdentifier' | 'uid' | 'publicUrl' | 'status'>, donor: DonorUser) {
  return {
    tagId: card.publicIdentifier,
    uid: card.uid,
    user: donorDto(donor),
    publicUrl: card.publicUrl,
    status: card.status.toLowerCase(),
  }
}

async function cardById(tx: Transaction, id: string) {
  return tx.nfcCard.findUniqueOrThrow({
    where: { id },
    include: { user: { include: { donorProfile: true } }, configuredBy: true },
  })
}

async function requiredCard(tx: Transaction, tagId: string) {
  const card = await tx.nfcCard.findUnique({ where: { publicIdentifier: tagId.trim().toUpperCase() } })
  if (!card) throw new HttpError(404, 'Pulseira não encontrada.', 'TAG_NOT_FOUND')
  return card
}

async function requiredDonor(tx: Transaction, userId: string) {
  const user = await tx.user.findUnique({ where: { id: userId }, include: { donorProfile: true } })
  if (!user || user.role !== 'DONOR' || user.status !== 'ACTIVE') {
    throw new HttpError(404, 'Doador não encontrado.', 'DONOR_NOT_FOUND')
  }
  return user
}

async function ensureDonorAvailable(tx: Transaction, userId: string, excludeCardId?: string) {
  const existing = await tx.nfcCard.findFirst({
    where: {
      userId,
      id: excludeCardId ? { not: excludeCardId } : undefined,
      status: { in: [...currentStatuses] },
    },
  })
  if (existing) {
    throw new HttpError(409, 'Este doador já possui uma pulseira ativa ou pendente.', 'DONOR_ALREADY_HAS_ACTIVE_TAG')
  }
}

function blocked() {
  return new HttpError(423, 'Esta pulseira está bloqueada. Procure um administrador responsável.', 'TAG_BLOCKED')
}

async function serializable<T>(operation: (tx: Transaction) => Promise<T>): Promise<T> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await prisma.$transaction(operation, { isolationLevel: 'Serializable' })
    } catch (error) {
      if (error instanceof HttpError) throw error
      if (typeof error === 'object' && error && 'code' in error) {
        if (error.code === 'P2034' && attempt < 3) continue
        if (error.code === 'P2002') {
          throw new HttpError(409, 'Esta pulseira ou doador já possui um vínculo ativo.', 'TAG_ALREADY_LINKED')
        }
      }
      throw error
    }
  }
  throw new HttpError(409, 'Outra operação alterou esta pulseira. Tente novamente.', 'CONCURRENT_OPERATION')
}

export async function searchDonors(query: string) {
  const q = query.trim()
  const users = await prisma.user.findMany({
    where: {
      role: 'DONOR',
      status: 'ACTIVE',
      ...(q ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { id: { contains: q, mode: 'insensitive' } },
          { donorProfile: { is: { donorCode: { contains: q, mode: 'insensitive' } } } },
        ],
      } : {}),
    },
    include: { donorProfile: true },
    orderBy: { name: 'asc' },
    take: 20,
  })
  return { items: users.map(donorDto) }
}

export async function lookupTag(uidInput: string, role: Role) {
  const uid = normalizeUid(uidInput)
  const card = await prisma.nfcCard.findUnique({
    where: { uid },
    include: { user: { include: { donorProfile: true } }, configuredBy: true },
  })
  if (!card) {
    return {
      registered: false,
      tagId: null,
      uid,
      user: null,
      status: 'unregistered',
      publicUrl: null,
      configuredAt: null,
      configuredBy: null,
      canReconfigure: false,
    }
  }
  return tagDto(card, role)
}

export async function registerTag(input: { uid: string; userId: string }, operatorId: string, requestId?: string) {
  const uid = normalizeUid(input.uid)
  return serializable(async (tx) => {
    const existing = await tx.nfcCard.findUnique({ where: { uid } })
    if (existing) throw new HttpError(409, 'Esta pulseira já está vinculada.', 'TAG_ALREADY_LINKED')
    const donor = await requiredDonor(tx, input.userId)
    await ensureDonorAvailable(tx, donor.id)
    const sequence = await tx.$queryRaw<Array<{ value: bigint }>>`SELECT nextval('nfc_card_code_seq')::bigint AS value`
    const tagId = `PULSE-${sequence[0].value.toString().padStart(3, '0')}`
    const token = randomBytes(18).toString('base64url')
    const card = await tx.nfcCard.create({
      data: {
        uid,
        userId: donor.id,
        publicIdentifier: tagId,
        publicToken: token,
        legacyPublicIdEnabled: false,
        publicUrl: publicUrl(token),
        status: 'PENDING_WRITE',
        configuredById: operatorId,
      },
      include: { user: { include: { donorProfile: true } }, configuredBy: true },
    })
    await tx.nfcConfigurationLog.create({
      data: {
        tagId: card.id,
        userId: donor.id,
        newUserId: donor.id,
        operatorId,
        action: 'LINK',
        requestId,
        metadata: { status: 'pending_write' },
      },
    })
    return linkDto(card, donor)
  })
}

export async function confirmWrite(tagId: string, operatorId: string, role: Role, requestId?: string) {
  return serializable(async (tx) => {
    const current = await requiredCard(tx, tagId)
    if (current.status === 'BLOCKED') throw blocked()
    if (current.status === 'ACTIVE') return tagDto(await cardById(tx, current.id), role)
    if (!['PENDING_WRITE', 'PENDING_RECONFIGURATION', 'WRITE_FAILED'].includes(current.status)) {
      throw new HttpError(409, 'A pulseira não possui uma gravação pendente.', 'INVALID_TAG_STATE')
    }
    await tx.nfcCard.update({
      where: { id: current.id },
      data: {
        status: 'ACTIVE',
        writtenAt: new Date(),
        unlinkedAt: null,
        configuredById: operatorId,
        legacyPublicIdEnabled: false,
        version: { increment: 1 },
      },
    })
    await tx.nfcConfigurationLog.create({
      data: {
        tagId: current.id,
        userId: current.userId,
        newUserId: current.userId,
        operatorId,
        action: 'WRITE_CONFIRMED',
        requestId,
        metadata: { status: 'active' },
      },
    })
    return tagDto(await cardById(tx, current.id), role)
  })
}

export async function reconfigureTag(tagId: string, userId: string, operatorId: string, requestId?: string) {
  return serializable(async (tx) => {
    const current = await requiredCard(tx, tagId)
    if (current.status === 'BLOCKED') throw blocked()
    const donor = await requiredDonor(tx, userId)
    await ensureDonorAvailable(tx, donor.id, current.id)
    const request = await tx.nfcReconfigurationRequest.create({
      data: {
        tagId: current.id,
        requestedById: operatorId,
        approvedById: operatorId,
        status: 'APPROVED',
        approvedAt: new Date(),
        reason: 'Reconfiguração administrativa aprovada.',
      },
    })
    await tx.nfcConfigurationLog.create({
      data: {
        tagId: current.id,
        userId: donor.id,
        previousUserId: current.userId,
        newUserId: donor.id,
        operatorId,
        action: 'RECONFIGURE_REQUESTED',
        requestId,
        metadata: { reconfigurationRequestId: request.id },
      },
    })
    const updated = await tx.nfcCard.update({
      where: { id: current.id },
      data: {
        userId: donor.id,
        status: 'PENDING_RECONFIGURATION',
        writtenAt: null,
        configuredById: operatorId,
        version: { increment: 1 },
      },
      include: { user: { include: { donorProfile: true } }, configuredBy: true },
    })
    await tx.nfcConfigurationLog.create({
      data: {
        tagId: current.id,
        userId: donor.id,
        previousUserId: current.userId,
        newUserId: donor.id,
        operatorId,
        action: 'RECONFIGURED',
        requestId,
        metadata: { status: 'pending_reconfiguration' },
      },
    })
    return linkDto(updated, donor)
  })
}

export async function unlinkTag(tagId: string, operatorId: string, requestId?: string) {
  await serializable(async (tx) => {
    const current = await requiredCard(tx, tagId)
    if (current.status === 'BLOCKED') throw blocked()
    if (current.status === 'UNLINKED') return
    await tx.nfcCard.update({
      where: { id: current.id },
      data: {
        userId: null,
        status: 'UNLINKED',
        unlinkedAt: new Date(),
        configuredById: operatorId,
        version: { increment: 1 },
      },
    })
    await tx.nfcConfigurationLog.create({
      data: {
        tagId: current.id,
        userId: current.userId,
        previousUserId: current.userId,
        operatorId,
        action: 'UNLINKED',
        requestId,
        metadata: { status: 'unlinked' },
      },
    })
  })
}

export async function configurationLogs() {
  const logs = await prisma.nfcConfigurationLog.findMany({
    where: { action: { in: ['WRITE_CONFIRMED', 'ACTIVATED'] } },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      tag: true,
      newUser: true,
      operator: true,
    },
  })
  return {
    items: logs.map((log) => ({
      id: log.id,
      tagId: log.tag.publicIdentifier,
      donorName: log.newUser?.name ?? 'Doador não disponível',
      configuredAt: formatDate(log.createdAt),
      operatorName: log.operator.name,
      status: 'active',
      uid: log.tag.uid,
      publicUrl: log.tag.publicUrl,
    })),
  }
}

export const operatorRoles: Role[] = ['ADMIN', 'HEMOPE_OPERATOR']
