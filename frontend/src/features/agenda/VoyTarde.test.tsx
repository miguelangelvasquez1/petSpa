import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { horaActualMas } from '../../lib/formato'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

const DIA = '2999-01-18'
const TURNO = {
  groomerId: 7, groomerNombre: 'Ana', sedeId: 1, sedeNombre: 'Sede Centro', desde: '14:00:00', hasta: '18:00:00',
  retrasoId: null, llegada: null,
}
const afectada = (citaId: number, mascota: string, cambios = {}) => ({
  citaId, codigo: `PS-${citaId}`, inicio: `${DIA}T14:00:00-05:00`, mascota, cliente: 'Laura Gómez', telefono: '+573001234567',
  retrasoMin: 40, yaAvisado: false, tieneCanal: true, ...cambios,
})
const AGENDA = {
  'GET /sedes': { cuerpo: [] },
  [`GET /agenda?fecha=${DIA}`]: { cuerpo: { fecha: DIA, sedeId: null, citas: [] } },
  'GET /citas/pendientes-recoger': { cuerpo: [] },
}

describe('Voy tarde: retraso de un trabajador', () => {
  beforeEach(() => guardarSesion(sesionDe('GROOMER')))

  it('marca a los clientes afectados y avisa solo a los elegidos', async () => {
    let enviado: unknown
    simularApi({
      ...AGENDA,
      'GET /retrasos/turnos': { cuerpo: [TURNO] },
      'GET /retrasos/afectadas?groomerId=7&sedeId=1&llegada=14%3A40': {
        cuerpo: [afectada(50, 'Max'), afectada(51, 'Luna'), afectada(52, 'Toby', { tieneCanal: false }), afectada(53, 'Nina', { yaAvisado: true })],
      },
      'POST /retrasos': (cuerpo) => {
        enviado = cuerpo
        return { cuerpo: { retrasoId: 3, programados: 1, sinCanal: [] } }
      },
    })
    const persona = userEvent.setup()
    abrir(`/agenda?fecha=${DIA}`)
    await persona.click(await screen.findByRole('button', { name: 'Voy tarde' }))
    fireEvent.change(await screen.findByLabelText('¿A qué hora llegas?'), { target: { value: '14:40' } })

    const lista = await screen.findByRole('list', { name: 'Clientes afectados' })
    expect(within(lista).getByRole('checkbox', { name: /Max/ })).toBeChecked()
    expect(within(lista).getByRole('checkbox', { name: /Toby/ })).toBeDisabled()
    expect(within(lista).getByText(/Llamar/)).toBeInTheDocument()
    expect(within(lista).getByRole('checkbox', { name: /Nina/ })).not.toBeChecked()
    await persona.click(within(lista).getByRole('checkbox', { name: /Luna/ }))
    await persona.click(screen.getByRole('button', { name: 'Registrar retraso y avisar (1)' }))

    expect(enviado).toEqual({ groomerId: 7, sedeId: 1, llegada: '14:40', citaIds: [50] })
    expect(await screen.findByText(/Estamos enviando 1 aviso/)).toBeInTheDocument()
  })

  it('el administrador elige el trabajador y quita el retraso cuando llega', async () => {
    guardarSesion(sesionDe('ADMIN'))
    let quitado = false
    simularApi({
      ...AGENDA,
      'GET /retrasos/turnos': () => ({
        cuerpo: [quitado ? TURNO : { ...TURNO, retrasoId: 3, llegada: '14:40:00' }, { ...TURNO, groomerId: 8, groomerNombre: 'Beto' }],
      }),
      'DELETE /retrasos/3': () => { quitado = true; return { estado: 204 } },
    })
    const persona = userEvent.setup()
    abrir(`/agenda?fecha=${DIA}`)
    await persona.click(await screen.findByRole('button', { name: 'Trabajador con retraso' }))
    await persona.click(await screen.findByRole('button', { name: /Ana/ }))
    await persona.click(screen.getByRole('button', { name: 'Ya llegó' }))
    expect(await screen.findByRole('button', { name: /Ana/ })).toBeInTheDocument()
    await expect.poll(() => screen.queryByRole('button', { name: 'Ya llegó' })).toBeNull()
    expect(quitado).toBe(true)
  })

  it('los atajos redondean la hora hacia arriba a 5 minutos, en la zona del negocio', () => {
    expect(horaActualMas(30, Date.parse('2027-01-18T14:02:00-05:00'))).toBe('14:35')
  })
})
