import { describe, expect, it } from 'vitest'
import { HttpError } from '../lib/http.js'
import { normalizeUid } from './nfc.service.js'

describe('normalizeUid', () => {
  it('normaliza separadores e letras', () => {
    expect(normalizeUid('04:a1-b2 c3:d4')).toBe('04A1B2C3D4')
  })

  it('recusa valor que não representa UID hexadecimal', () => {
    expect(() => normalizeUid('PULSE-DEMO-001')).toThrow(HttpError)
    expect(() => normalizeUid('123')).toThrow('O UID da pulseira é inválido.')
  })
})
