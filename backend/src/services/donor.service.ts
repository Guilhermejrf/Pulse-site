import type { Achievement, Donation } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { HttpError } from '../lib/http.js'

export function levelFromDonationCount(count: number) { if (count >= 50) return 'Doador Diamante'; if (count >= 10) return 'Doador Platina'; if (count >= 5) return 'Doador Ouro'; if (count >= 1) return 'Doador Bronze'; return 'Doador PULSE' }
export function donationDto(donation: Pick<Donation, 'id' | 'donationDate' | 'donationType' | 'hemocenterName'>) { return { id: donation.id, date: donation.donationDate, type: donation.donationType, hemocenter: donation.hemocenterName } }
export function achievementDto(achievement: Achievement, unlocked: boolean, unlockedAt?: Date) { return { id: achievement.id, title: achievement.name, description: achievement.description, unlocked, ...(unlockedAt ? { unlockedAt } : {}) } }

export async function donorSummary(userId: string) {
  const [user, donationCount, profile] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } }),
    prisma.donation.count({ where: { userId } }),
    prisma.donorProfile.findUnique({ where: { userId } }),
  ])
  if (!user) throw new HttpError(404, 'Doador não encontrado.')
  const nextLevelDonationGoal = donationCount < 1 ? 1 : donationCount < 5 ? 5 : donationCount < 10 ? 10 : donationCount < 50 ? 50 : undefined
  return { id: user.id, name: user.name, firstName: user.name.split(' ')[0], email: user.email, donationCount, level: levelFromDonationCount(donationCount), nextLevelDonationGoal, bloodType: profile?.bloodType ?? undefined }
}

export async function processAchievements(userId: string, donationCount: number) {
  const eligible = await prisma.achievement.findMany({ where: { requiredDonations: { lte: donationCount } } })
  const existing = await prisma.userAchievement.findMany({ where: { userId, achievementId: { in: eligible.map((item) => item.id) } }, select: { achievementId: true } })
  const known = new Set(existing.map((item) => item.achievementId))
  const newItems = eligible.filter((item) => !known.has(item.id))
  if (newItems.length) await prisma.userAchievement.createMany({ data: newItems.map((item) => ({ userId, achievementId: item.id })), skipDuplicates: true })
  return newItems.map((item) => achievementDto(item, true))
}
