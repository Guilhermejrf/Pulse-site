import { apiRequest } from './api'
import type { Achievement, Campaign, Donation, DonorProfile, PublicPulseCard } from '../types'

export const donorService = {
  profile: (token: string) => apiRequest<DonorProfile>('/api/me', { token }),
  donations: (token: string) => apiRequest<Donation[]>('/api/me/donations', { token }),
  achievements: (token: string) => apiRequest<Achievement[]>('/api/me/achievements', { token }),
  campaigns: (token: string) => apiRequest<Campaign[]>('/api/me/campaigns', { token }),
  pulseCards: (token: string) => apiRequest<PublicPulseCard[]>('/api/me/pulse-cards', { token }),
}
