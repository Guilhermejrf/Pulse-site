import { describe, expect, it } from 'vitest'
import { levelFromDonationCount } from './donor.service.js'
describe('níveis de doação', () => { it('atribui os marcos no backend', () => { expect(levelFromDonationCount(0)).toBe('Doador PULSE'); expect(levelFromDonationCount(1)).toBe('Doador Bronze'); expect(levelFromDonationCount(5)).toBe('Doador Ouro'); expect(levelFromDonationCount(50)).toBe('Doador Diamante') }) })
