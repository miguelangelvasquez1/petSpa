import { describe, expect, it } from 'vitest'
import { edad, fecha, hoy, telefonoE164, telefonoLegible } from './formato'

describe('formato', () => {
  it('normaliza el celular a E.164', () => {
    expect(telefonoE164('300 123 4567')).toBe('+573001234567')
    expect(telefonoE164('+57 300-123-4567')).toBe('+573001234567')
    expect(telefonoE164('12345')).toBeNull()
    expect(telefonoLegible('+573001234567')).toBe('300 123 4567')
  })

  it('calcula la edad contando si ya cumplió', () => {
    expect(edad('2023-12-13', '2026-12-12')).toBe('2 años')
    expect(edad('2023-12-12', '2026-12-12')).toBe('3 años')
    expect(edad('2026-10-20', '2026-12-12')).toBe('1 mes')
    expect(edad('2026-12-01', '2026-12-12')).toBe('Menos de 1 mes')
  })

  it('usa la fecha de Bogotá y no corre los días', () => {
    expect(hoy(new Date('2026-12-13T02:00:00Z'))).toBe('2026-12-12')
    expect(fecha('2026-01-15')).toContain('15')
  })
})
