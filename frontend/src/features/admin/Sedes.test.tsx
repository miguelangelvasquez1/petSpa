import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

// Sedes y horarios ficticios: los reales están pendientes de definir por el negocio.
const CENTRO = {
  id: 1, nombre: 'Sede Centro', direccion: 'Calle 1', activa: true,
  horarios: [{ diaSemana: 1, horaApertura: '08:00:00', horaCierre: '12:00:00' }],
}
const NORTE = { id: 2, nombre: 'Sede Norte', direccion: 'Calle 2', activa: true, horarios: [] }
const ANA = { id: 7, nombre: 'Ana', email: 'ana@example.com', esAdmin: false, activo: true }

describe('HU-4: sedes y asignación de trabajadores', () => {
  beforeEach(() => guardarSesion(sesionDe('ADMIN')))

  it('marca el horario pendiente y asigna una sede desde la matriz, solo con las sedes que atienden ese día', async () => {
    let enviado: unknown
    simularApi({
      'GET /sedes?incluirInactivas=true': { cuerpo: [CENTRO, NORTE] },
      'GET /groomers': { cuerpo: [ANA] },
      'GET /asignaciones': { cuerpo: [] },
      'GET /ausencias': { cuerpo: [] },
      'PUT /groomers/7/asignaciones': (cuerpo) => {
        enviado = cuerpo
        return { cuerpo: [{ groomerId: 7, diaSemana: 1, sedeId: 1 }] }
      },
    })
    const persona = userEvent.setup()
    abrir('/admin/sedes')
    expect(await screen.findByText('Horario pendiente')).toBeInTheDocument()

    const celda = screen.getByRole('combobox', { name: 'Ana, lunes' })
    expect(within(celda).getAllByRole('option').map((o) => o.textContent)).toEqual(['Descansa', 'Sede Centro'])
    expect(screen.queryByRole('combobox', { name: 'Ana, martes' })).not.toBeInTheDocument()
    await persona.selectOptions(celda, 'Sede Centro')
    expect(enviado).toEqual({ dias: [{ diaSemana: 1, sedeId: 1 }] })
  })

  it('no propone horarios y exige apertura y cierre en orden para los días marcados', async () => {
    let horarios: unknown
    simularApi({
      'POST /sedes': { estado: 201, cuerpo: { ...NORTE, id: 9 } },
      'PUT /sedes/9/horarios': (cuerpo) => {
        horarios = cuerpo
        return { cuerpo: { ...NORTE, id: 9 } }
      },
      'GET /sedes?incluirInactivas=true': { cuerpo: [] },
      'GET /groomers': { cuerpo: [] },
      'GET /asignaciones': { cuerpo: [] },
      'GET /ausencias': { cuerpo: [] },
    })
    const persona = userEvent.setup()
    abrir('/admin/sedes/nueva')
    await persona.type(screen.getByLabelText(/nombre/i), 'Sede Norte')
    await persona.type(screen.getByLabelText(/dirección/i), 'Calle 2')
    await persona.click(screen.getByRole('checkbox', { name: 'Martes' }))
    const abre = screen.getByLabelText('Abre (martes)')
    expect(abre).toHaveValue('')
    await persona.type(abre, '13:00')
    await persona.type(screen.getByLabelText('Cierra (martes)'), '09:00')
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Debe ser después de la apertura')).toBeInTheDocument()

    await persona.clear(screen.getByLabelText('Cierra (martes)'))
    await persona.type(screen.getByLabelText('Cierra (martes)'), '17:00')
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('heading', { name: 'Sedes y trabajadores' })).toBeInTheDocument()
    expect(horarios).toEqual({ horarios: [{ diaSemana: 2, horaApertura: '13:00', horaCierre: '17:00' }] })
  })
})
