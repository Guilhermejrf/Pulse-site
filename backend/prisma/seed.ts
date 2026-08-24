import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  const passwordHash = await bcrypt.hash('Pulse123!', 12)
  const donor = await prisma.user.upsert({ where: { email: 'guilherme@pulse.local' }, update: { name: 'Guilherme José Rodrigues de Freitas', passwordHash, role: 'DONOR', status: 'ACTIVE' }, create: { name: 'Guilherme José Rodrigues de Freitas', email: 'guilherme@pulse.local', passwordHash, role: 'DONOR', status: 'ACTIVE' } })
  const admin = await prisma.user.upsert({ where: { email: 'admin@pulse.local' }, update: { passwordHash, role: 'ADMIN', status: 'ACTIVE' }, create: { name: 'Administração PULSE', email: 'admin@pulse.local', passwordHash, role: 'ADMIN', status: 'ACTIVE' } })
  await prisma.user.upsert({ where: { email: 'operador@pulse.local' }, update: { passwordHash, role: 'HEMOPE_OPERATOR', status: 'ACTIVE' }, create: { name: 'Operador HEMOPE', email: 'operador@pulse.local', passwordHash, role: 'HEMOPE_OPERATOR', status: 'ACTIVE' } })
  await prisma.donorProfile.upsert({ where: { userId: donor.id }, update: { bloodType: 'O+', bloodTypePublic: true, donorCode: '0000143365' }, create: { userId: donor.id, bloodType: 'O+', bloodTypePublic: true, donorCode: '0000143365' } })
  const first = await prisma.achievement.upsert({ where: { name: 'Primeira Doação' }, update: {}, create: { name: 'Primeira Doação', description: 'Primeira doação realizada.', requiredDonations: 1, icon: 'heart' } })
  const gold = await prisma.achievement.upsert({ where: { name: 'Doador Ouro' }, update: {}, create: { name: 'Doador Ouro', description: '5 doações realizadas.', requiredDonations: 5, icon: 'medal' } })
  const diamond = await prisma.achievement.upsert({ where: { name: '50 doações' }, update: {}, create: { name: '50 doações', description: 'Marco de 50 doações realizadas.', requiredDonations: 50, icon: 'certificate' } })
  const publicToken = 'pulse-demo-public-token-001'
  const card = await prisma.nfcCard.upsert({
    where: { uid: '04A1B2C3D4' },
    update: { userId: donor.id, publicIdentifier: 'PULSE-001', publicToken, legacyPublicIdEnabled: false, publicUrl: `http://localhost:4173/p/${publicToken}`, status: 'ACTIVE', writtenAt: new Date(), configuredById: admin.id },
    create: { uid: '04A1B2C3D4', userId: donor.id, publicIdentifier: 'PULSE-001', publicToken, legacyPublicIdEnabled: false, publicUrl: `http://localhost:4173/p/${publicToken}`, status: 'ACTIVE', writtenAt: new Date(), configuredById: admin.id },
  })
  const activationLog = await prisma.nfcConfigurationLog.findFirst({ where: { tagId: card.id, action: 'WRITE_CONFIRMED' } })
  if (!activationLog) await prisma.nfcConfigurationLog.create({ data: { tagId: card.id, userId: donor.id, newUserId: donor.id, operatorId: admin.id, action: 'WRITE_CONFIRMED', metadata: { seed: true } } })
  await prisma.$executeRawUnsafe(`SELECT setval('nfc_card_code_seq', COALESCE((SELECT MAX(CAST(SUBSTRING("public_identifier" FROM '^PULSE-([0-9]+)$') AS INTEGER)) FROM "nfc_cards" WHERE "public_identifier" ~ '^PULSE-[0-9]+$'), 0) + 1, false)`)
  for (let index = 1; index <= 50; index += 1) await prisma.donation.upsert({ where: { idempotencyKey: `seed-pulse-001-${index}` }, update: {}, create: { userId: donor.id, nfcCardId: card.id, operatorId: admin.id, donationType: 'WHOLE_BLOOD', donationDate: new Date(2023, (index - 1) % 12, 1 + (index % 26)), idempotencyKey: `seed-pulse-001-${index}` } })
  for (const achievement of [first, gold, diamond]) await prisma.userAchievement.upsert({ where: { userId_achievementId: { userId: donor.id, achievementId: achievement.id } }, update: {}, create: { userId: donor.id, achievementId: achievement.id } })
  let campaign = await prisma.campaign.findFirst({ where: { name: 'Doe Sangue' } }); if (!campaign) campaign = await prisma.campaign.create({ data: { name: 'Doe Sangue', description: 'Campanha de incentivo à doação de sangue.', goal: 500, startDate: new Date(2026, 0, 1), endDate: new Date(2026, 11, 31), status: 'ACTIVE' } })
  await prisma.campaignParticipant.upsert({ where: { campaignId_userId: { campaignId: campaign.id, userId: donor.id } }, update: {}, create: { campaignId: campaign.id, userId: donor.id } })
  console.log('Seed concluído. Acesso doador: guilherme@pulse.local / Pulse123!')
}
main().finally(async () => prisma.$disconnect())
