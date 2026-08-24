import { apiRequest } from './api'
import type { PublicPulseCard } from '../types'

export const pulseService = {
  getPublicCard: (identifier: string) =>
    apiRequest<PublicPulseCard>(`/api/public/pulse/${encodeURIComponent(identifier)}`),
}
