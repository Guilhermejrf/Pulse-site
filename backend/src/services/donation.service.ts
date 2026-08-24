import type { DonationType } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { HttpError } from '../lib/http.js'
import { achievementDto, donationDto, levelFromDonationCount } from './donor.service.js'

export async function registerDonation(input: { nfcUid: string; donationType: DonationType; idempotencyKey: string }, operatorId: string) {
  const existing = await prisma.donation.findUnique({ where: { idempotencyKey: input.idempotencyKey } })
  if (existing) return donationResult(existing, [])
  try {
    return await prisma.$transaction(async (tx) => {
      const card = await tx.nfcCard.findUnique({ where: { uid: input.nfcUid.trim().toUpperCase() }, include: { user: true } })
      if (!card) throw new HttpError(404, 'Pulseira não encontrada.')
      if (card.status !== 'ACTIVE' || !card.userId || !card.user) throw new HttpError(422, 'A pulseira não está ativa para registrar uma doação.')
      const donation = await tx.donation.create({ data: { userId: card.userId, nfcCardId: card.id, operatorId, donationType: input.donationType, idempotencyKey: input.idempotencyKey } })
      const totalDonations = await tx.donation.count({ where: { userId: card.userId } })
      const achievements = await tx.achievement.findMany({ where: { requiredDonations: { lte: totalDonations } } })
      const unlocked = await tx.userAchievement.findMany({ where: { userId: card.userId, achievementId: { in: achievements.map((item) => item.id) } }, select: { achievementId: true } })
      const known = new Set(unlocked.map((item) => item.achievementId))
      const newAchievements = achievements.filter((item) => !known.has(item.id))
      if (newAchievements.length) await tx.userAchievement.createMany({ data: newAchievements.map((item) => ({ userId: card.userId!, achievementId: item.id })), skipDuplicates: true })
      return { success: true, donation: donationDto(donation), donor: { id: card.user.id, name: card.user.name }, summary: { totalDonations, level: levelFromDonationCount(totalDonations) }, newAchievements: newAchievements.map((item) => achievementDto(item, true)) }
    })
  } catch (error) {
    if (error instanceof HttpError) throw error
    if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') { const saved = await prisma.donation.findUnique({ where: { idempotencyKey: input.idempotencyKey } }); if (saved) return donationResult(saved, []) }
    throw error
  }
}
async function donationResult(donation: { id: string; userId: string; donationType: DonationType; donationDate: Date; hemocenterName: string }, newAchievements: unknown[]) {
  const [donor, totalDonations] = await Promise.all([prisma.user.findUniqueOrThrow({ where: { id: donation.userId } }), prisma.donation.count({ where: { userId: donation.userId } })])
  return { success: true, donation: donationDto(donation), donor: { id: donor.id, name: donor.name }, summary: { totalDonations, level: levelFromDonationCount(totalDonations) }, newAchievements }
}
export async function adminDonations() { const donations = await prisma.donation.findMany({ orderBy: { donationDate: 'desc' }, take: 100, include: { user: { select: { id: true, name: true } }, nfcCard: { select: { publicIdentifier: true } }, operator: { select: { id: true, name: true } } } }); return donations.map((item) => ({ ...donationDto(item), donor: item.user, identifier: item.nfcCard.publicIdentifier, operator: item.operator })) }
