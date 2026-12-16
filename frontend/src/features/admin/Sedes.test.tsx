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
const LUIS = { ...ANA, id: 8, nombre: 'Luis', email: 'luis@example.com' }

describe('HU-4: sedes y asignación de trabajadores', () => {
  beforeEach(() => guardarSesion(sesionDe('ADMIN')))

  it('marca el horario pendiente y arma un tramo con varios trabajadores, solo en las sedes que atienden ese día', async () => {
    let enviado: unknown
    simularApi({
      'GET /sedes?incluirInactivas=true': { cuerpo: [CENTRO, NORTE] },
      'GET /groomers': { cuerpo: [ANA, LUIS] },
      'GET /asignaciones': { cuerpo: [] },
      'GET /ausencias': { cuerpo: [] },
      'PUT /asignaciones': (cuerpo) => {
        enviado = cuerpo
        return { cuerpo: [] }
      },
    })
    const persona = userEvent.setup()
    abrir('/admin/sedes')
    expect(await screen.findByText('Horario pendiente')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar martes' })).not.toBeInTheDocument()

    await persona.click(screen.getByRole('button', { name: 'Editar lunes' }))
    const editor = within(screen.getByRole('form', { name: 'Tramos del lunes' }))
    expect(within(editor.getByLabelText('Sede')).getAllByRole('option').map((o) => o.textContent))
      .toEqual(['Elige…', 'Sede Centro'])
    await persona.selectOptions(editor.getByLabelText('Sede'), 'Sede Centro')
    await persona.click(editor.getByRole('button', { name: 'Guardar' }))
    expect(editor.getByText(/Marca quién trabaja/)).toBeInTheDocument()
    await persona.click(editor.getByRole('button', { name: 'Ana' }))
    await persona.click(editor.getByRole('button', { name: 'Luis' }))
    await persona.click(editor.getByRole('button', { name: 'Guardar' }))
    expect(enviado).toEqual({ diasSemana: [1], tramos: [{ sedeId: 1, horaInicio: null, horaFin: null, groomerIds: [7, 8] }] })
  })

  it('mueve al equipo de sede en la tarde y lo repite en otro día', async () => {
    let enviado: unknown
    const centro = { ...CENTRO, horarios: [...CENTRO.horarios, { ...CENTRO.horarios[0], diaSemana: 2 }] }
    const norte = { ...NORTE, horarios: [{ diaSemana: 1, horaApertura: '13:00:00', horaCierre: '18:00:00' }] }
    const manana = { diaSemana: 1, sedeId: 1, horaInicio: '08:00:00', horaFin: '12:00:00' }
    simularApi({
      'GET /sedes?incluirInactivas=true': { cuerpo: [centro, norte] },
      'GET /groomers': { cuerpo: [ANA, LUIS] },
      'GET /asignaciones': { cuerpo: [{ groomerId: 7, ...manana }, { groomerId: 8, ...manana }] },
      'GET /ausencias': { cuerpo: [] },
      'PUT /asignaciones': (cuerpo) => {
        enviado = cuerpo
        return { cuerpo: [] }
      },
    })
    const persona = userEvent.setup()
    abrir('/admin/sedes')
    await persona.click(await screen.findByRole('button', { name: 'Editar lunes' }))
    expect(within(screen.getByRole('row', { name: /^Lunes/ })).getByText('Ana, Luis')).toBeInTheDocument()
    const editor = within(screen.getByRole('form', { name: 'Tramos del lunes' }))
    await persona.click(editor.getByRole('button', { name: 'Añadir tramo' }))
    await persona.selectOptions(editor.getAllByLabelText('Sede')[1], 'Sede Norte')
    await persona.type(editor.getAllByLabelText('Desde')[1], '13:00')
    await persona.click(editor.getByRole('button', { name: 'Guardar' }))
    expect(editor.getByText(/Escribe las dos horas/)).toBeInTheDocument()
    await persona.type(editor.getAllByLabelText('Hasta')[1], '18:00')
    await persona.click(editor.getByRole('button', { name: 'Martes' }))
    await persona.click(editor.getByRole('button', { name: 'Guardar' }))
    expect(enviado).toEqual({ diasSemana: [1, 2], tramos: [
      { sedeId: 1, horaInicio: '08:00', horaFin: '12:00', groomerIds: [7, 8] },
      { sedeId: 2, horaInicio: '13:00', horaFin: '18:00', groomerIds: [7, 8] },
    ] })
  })

  it('registra una ausencia por rango y horas, y muestra las citas que quedan sin cupo', async () => {
    let enviado: unknown
    const cita = {
      id: 40, codigo: 'PS-7K3M', inicio: '2099-03-02T09:00:00-05:00', sede: { id: 1, nombre: 'Sede Centro' },
      mascota: { id: 5, nombre: 'Max' }, cliente: { id: 2, nombre: 'Laura', telefono: '+573000000000' },
    }
    simularApi({
      'GET /sedes?incluirInactivas=true': { cuerpo: [CENTRO] },
      'GET /groomers': { cuerpo: [ANA] },
      'GET /asignaciones': { cuerpo: [] },
      'GET /ausencias': { cuerpo: [] },
      'POST /ausencias': (cuerpo) => {
        enviado = cuerpo
        return { estado: 201, cuerpo: { id: 1, groomerNombre: 'Ana', ...(cuerpo as object) } }
      },
      'GET /citas/sin-cupo?desde=2099-03-02&hasta=2099-03-06': { cuerpo: [cita] },
    })
    const persona = userEvent.setup()
    abrir('/admin/sedes')
    await persona.selectOptions(await screen.findByLabelText('Trabajador'), 'Ana')
    await persona.type(screen.getByLabelText('Desde'), '2099-03-02')
    await persona.type(screen.getByLabelText('Hasta (opcional)'), '2099-03-06')
    await persona.type(screen.getByLabelText('Hora inicial (opcional)'), '08:00')
    await persona.click(screen.getByRole('button', { name: 'Registrar ausencia' }))
    expect(screen.getByText(/Escribe las dos horas/)).toBeInTheDocument()
    await persona.type(screen.getByLabelText('Hora final (opcional)'), '12:00')
    await persona.click(screen.getByRole('button', { name: 'Registrar ausencia' }))
    expect(await screen.findByRole('link', { name: 'PS-7K3M' })).toHaveAttribute('href', '/agenda/citas/40')
    expect(enviado).toEqual({ groomerId: 7, desde: '2099-03-02', hasta: '2099-03-06', horaInicio: '08:00', horaFin: '12:00' })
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
