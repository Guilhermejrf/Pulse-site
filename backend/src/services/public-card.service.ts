import { prisma } from '../lib/prisma.js'
import { HttpError } from '../lib/http.js'
import { achievementDto, levelFromDonationCount } from './donor.service.js'

export async function publicPulseCard(publicToken: string) {
  const card = await prisma.nfcCard.findFirst({ where: { OR: [{ publicToken }, { publicIdentifier: publicToken, legacyPublicIdEnabled: true }] }, include: { user: { include: { donorProfile: true, achievements: { include: { achievement: true } } } } } })
  if (!card) throw new HttpError(404, 'Carteirinha não encontrada.', 'PUBLIC_CARD_NOT_FOUND')
  if (card.status !== 'ACTIVE' || !card.user) throw new HttpError(410, 'Esta pulseira está inativa.', 'PUBLIC_CARD_INACTIVE')
  const donations = await prisma.donation.count({ where: { userId: card.user.id } })
  const profile = card.user.donorProfile
  return {
    identifier: card.publicIdentifier,
    status: card.status,
    donor: { name: card.user.name, ...(profile?.donorCode ? { donorCode: profile.donorCode } : {}), ...(profile?.bloodTypePublic && profile.bloodType ? { bloodType: profile.bloodType } : {}) },
    donations,
    level: levelFromDonationCount(donations),
    achievements: card.user.achievements.map(({ achievement, unlockedAt }) => achievementDto(achievement, true, unlockedAt)),
  }
}
