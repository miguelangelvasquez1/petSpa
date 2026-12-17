import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

// Fechas lejanas para que la cita siempre esté en el futuro.
const CITA = {
  id: 40, codigo: 'PS-7K3M', estado: 'CONFIRMADA', canal: 'EN_LINEA', mascota: { id: 5, nombre: 'Max' },
  sede: { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1' }, inicio: '2999-01-18T08:00:00-05:00',
  fin: '2999-01-18T09:00:00-05:00', horaEstimadaRecogida: '2999-01-18T09:00:00-05:00', valorTotal: 1000,
  indicaciones: null, servicios: [{ id: 3, nombre: 'Baño', duracionMin: 60, valor: 1000 }],
}
const SEDE = { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1', activa: true, horarios: [] }

describe('HU-7: reprogramar o cancelar mi cita', () => {
  beforeEach(() => guardarSesion(sesionDe('CLIENTE')))

  it('dentro del plazo cancela con motivo', async () => {
    let motivo: unknown
    simularApi({
      'GET /citas/40': { cuerpo: CITA },
      'GET /condiciones': { cuerpo: { toleranciaLlegadaMin: null, plazoRecogidaMin: null, anticipacionCancelarH: 24 } },
      'POST /citas/40/cancelar': (cuerpo) => {
        motivo = cuerpo
        return { cuerpo: { ...CITA, estado: 'CANCELADA' } }
      },
      'GET /citas': { cuerpo: [] },
    })
    const persona = userEvent.setup()
    abrir('/citas/40')
    expect(await screen.findByText('Puedes reprogramarla o cancelarla hasta 24 horas antes.')).toBeInTheDocument()
    await persona.click(screen.getByRole('button', { name: 'Cancelar cita' }))
    await persona.type(screen.getByLabelText(/por qué la cancelas/i), 'Viaje')
    await persona.click(screen.getByRole('button', { name: 'Sí, cancelar la cita' }))
    expect(motivo).toEqual({ motivo: 'Viaje' })
    expect(await screen.findByText('Cancelada')).toBeInTheDocument()
  })

  it('sin anticipación definida indica escribir por WhatsApp', async () => {
    simularApi({
      'GET /citas/40': { cuerpo: CITA },
      'GET /condiciones': { cuerpo: { toleranciaLlegadaMin: null, plazoRecogidaMin: null, anticipacionCancelarH: null } },
    })
    abrir('/citas/40')
    expect(await screen.findByText(/Escríbenos por WhatsApp para cambiarla o cancelarla/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancelar cita' })).not.toBeInTheDocument()
  })

  it('con un retraso avisado puede cambiarla sin el plazo', async () => {
    simularApi({
      'GET /citas/40': { cuerpo: { ...CITA, retrasoMin: 40 } },
      'GET /condiciones': { cuerpo: { toleranciaLlegadaMin: null, plazoRecogidaMin: null, anticipacionCancelarH: 24 * 365 * 2000 } },
    })
    abrir('/citas/40')
    expect(await screen.findByText(/retraso de unos 40 minutos.*8:40/)).toBeInTheDocument()
    expect(await screen.findByText(/sin importar el plazo/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reprogramar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar cita' })).toBeInTheDocument()
  })

  it('reprograma a una hora libre de la misma sede', async () => {
    let enviado: unknown
    const DIA = '2999-01-19'
    const NUEVA = `${DIA}T10:00:00-05:00`
    simularApi({
      'GET /citas/40': { cuerpo: CITA },
      'GET /sedes': { cuerpo: [SEDE] },
      'GET /citas/40/disponibilidad?sedeId=1': { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: [DIA], franjas: null } },
      [`GET /citas/40/disponibilidad?sedeId=1&fecha=${DIA}`]: { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: null, franjas: [NUEVA] } },
      'POST /citas/40/reprogramar': (cuerpo) => {
        enviado = cuerpo
        return { cuerpo: { ...CITA, inicio: NUEVA } }
      },
      'GET /condiciones': { cuerpo: { toleranciaLlegadaMin: null, plazoRecogidaMin: null, anticipacionCancelarH: 24 } },
    })
    const persona = userEvent.setup()
    abrir('/citas/40/reprogramar')
    await persona.click(await screen.findByRole('button', { name: /19 de ene/ }))
    await persona.click(await screen.findByRole('button', { name: /10:00/ }))
    await persona.click(screen.getByRole('button', { name: 'Confirmar nueva hora' }))
    expect(enviado).toEqual({ inicio: NUEVA, sedeId: 1 })
    expect(await screen.findByText(/Tu cita quedó reprogramada/)).toBeInTheDocument()
  })
})
