import { apiRequest } from './api'
import type { PublicPulseCard } from '../types'

export const pulseService = {
  getPublicCard: (publicToken: string) =>
    apiRequest<PublicPulseCard>(`/api/public/pulse/${encodeURIComponent(publicToken)}?refresh=${Date.now()}`, {
      cache: 'no-store',
    }),
}
