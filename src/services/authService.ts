import { apiRequest } from './api'
import type { DonorProfile, Session } from '../types'

export const authService = {
  login: (email: string, password: string) =>
    apiRequest<Session>('/api/auth/login', { method: 'POST', body: { email, password } }),
  me: (token: string) => apiRequest<DonorProfile>('/api/auth/me', { token }),
}
