import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

const MASCOTA = {
  id: 5, clienteId: 2, nombre: 'Max', raza: 'Poodle', tamano: 'PEQUENO', fechaNacimiento: null,
  vacunacionVence: null, desparasitacionVence: null, notas: null, tieneFoto: false, tieneCarnet: false,
  agresiva: false, noAdmitir: false,
}
const OBSERVACION = { id: 7, citaId: 40, texto: 'Se asusta con el secador', autor: 'Ana', fecha: '2027-01-18T10:00:00-05:00' }
const HISTORIAL = {
  mascotaId: 5,
  citas: [{
    id: 40, codigo: 'PS-7K3M', estado: 'ENTREGADA', inicio: '2027-01-18T08:00:00-05:00',
    sede: { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1' }, groomer: { id: 3, nombre: 'Ana' },
    servicios: [{ id: 3, nombre: 'Baño', duracionMin: 60, valor: 1000 }], valorTotal: 1000, indicaciones: null,
    motivoCancelacion: null, observaciones: [OBSERVACION],
  }],
  observacionesGenerales: [],
  cambiosAlerta: [{ alerta: 'AGRESIVA', etiqueta: 'Agresiva', activa: true, autor: 'Ana', fecha: '2027-01-18T10:05:00-05:00' }],
}

describe('HU-10, HU-18 y HU-19: ficha de la mascota para el personal', () => {
  beforeEach(() => guardarSesion(sesionDe('GROOMER')))

  it('muestra «Carnet sin registrar», el historial con observaciones y marca una alerta', async () => {
    let alertas: unknown
    let observacion: unknown
    simularApi({
      'GET /mascotas/5': { cuerpo: MASCOTA },
      'GET /mascotas/5/historial': { cuerpo: HISTORIAL },
      'PATCH /mascotas/5/alertas': (cuerpo) => {
        alertas = cuerpo
        return { cuerpo: { ...MASCOTA, noAdmitir: true } }
      },
      'POST /mascotas/5/observaciones': (cuerpo) => {
        observacion = cuerpo
        return { estado: 201, cuerpo: { ...OBSERVACION, id: 8, citaId: null } }
      },
    })
    const persona = userEvent.setup()
    abrir('/mascotas/5')
    expect(await screen.findByText('Carnet sin registrar.')).toBeInTheDocument()
    const servicios = await screen.findByRole('list', { name: 'Servicios anteriores' })
    expect(within(servicios).getByText('Se asusta con el secador')).toBeInTheDocument()
    expect(screen.getByText(/Marcó «Agresiva» · Ana/)).toBeInTheDocument()

    await persona.click(screen.getByRole('checkbox', { name: 'No admitir' }))
    expect(alertas).toEqual({ noAdmitir: true })
    expect(await screen.findByRole('checkbox', { name: 'No admitir' })).toBeChecked()

    await persona.type(screen.getByLabelText(/Nueva observación/), 'Prefiere bozal suave')
    await persona.click(screen.getByRole('button', { name: 'Guardar observación' }))
    expect(observacion).toEqual({ texto: 'Prefiere bozal suave' })
  })

  it('el cliente no ve alertas internas ni historial (Ley 1581) y sí ve el carnet vencido', async () => {
    guardarSesion(sesionDe('CLIENTE'))
    const { agresiva: _a, noAdmitir: _n, ...deCliente } = MASCOTA
    simularApi({ 'GET /mascotas/5': { cuerpo: { ...deCliente, vacunacionVence: '2020-03-01' } } })
    abrir('/mascotas/5')
    expect(await screen.findByText(/La vacunación está vencida desde el 1 de mar/)).toBeInTheDocument()
    expect(screen.queryByText('Alertas internas')).not.toBeInTheDocument()
    expect(screen.queryByText('Historial y observaciones')).not.toBeInTheDocument()
  })
})
