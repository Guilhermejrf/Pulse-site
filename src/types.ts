export type PulseStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED' | string

export interface Achievement {
  id: string
  title: string
  description?: string
  unlocked?: boolean
  unlockedAt?: string
}

export interface PublicPulseCard {
  identifier: string
  status: PulseStatus
  donations?: number
  level?: string
  achievements?: Achievement[]
  donor?: {
    firstName?: string
    name?: string
    bloodType?: string
    donorCode?: string
    donationCount?: number
    level?: string
    achievements?: Achievement[]
  }
}

export interface Donation {
  id: string
  date: string
  type?: string
  hemocenter?: string
}

export interface Campaign {
  id: string
  title: string
  description?: string
  targetDonations?: number
  currentDonations?: number
  joined?: boolean
}

export interface DonorProfile {
  id: string
  firstName?: string
  name?: string
  email?: string
  donationCount?: number
  level?: string
  nextLevelDonationGoal?: number
  bloodType?: string
  pulseCards?: PublicPulseCard[]
}

export interface Session {
  token: string
  user: DonorProfile
}
