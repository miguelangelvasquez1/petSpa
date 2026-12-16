import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

// Valores ficticios: precios, duraciones y horarios reales están pendientes de definir por el negocio.
const DIA = '2027-01-18'
const CITA = {
  id: 40, codigo: 'PS-7K3M', estado: 'CONFIRMADA', canal: 'EN_LINEA',
  cliente: { id: 2, nombre: 'Laura Gómez', telefono: '+573001234567', propietarioComplicado: false },
  mascota: {
    id: 5, nombre: 'Max', raza: 'Poodle', tamano: 'PEQUENO', fechaNacimiento: null, temperamento: 'TIMIDO', notas: 'Le dan miedo las tijeras',
    tieneFoto: false, desparasitacionVence: null, agresiva: true, noAdmitir: false,
  },
  sede: { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1' }, groomer: null,
  inicio: `${DIA}T08:00:00-05:00`, fin: `${DIA}T09:00:00-05:00`, horaEstimadaRecogida: `${DIA}T09:00:00-05:00`,
  horaLlegada: null, horaLista: null, horaEntrega: null, valorTotal: 1000, indicaciones: 'Moña azul',
  motivoCancelacion: null, servicios: [{ id: 3, nombre: 'Baño', duracionMin: 60, valor: 1000 }], llegadaTarde: null,
  avisosFallidos: [{ id: 9, tipo: 'CONFIRMACION', error: 'Falta definir «Tolerancia de llegada» en Configuración.' }],
}
const AVISO = {
  id: 9, tipo: 'CONFIRMACION', canal: 'WHATSAPP', estado: 'FALLIDA', programadaPara: `${DIA}T07:00:00-05:00`,
  enviadaEn: null, intentos: 1, error: 'Falta definir «Tolerancia de llegada» en Configuración.',
}

describe('HU-8, HU-12 y HU-17: agenda del día y ficha de recepción', () => {
  beforeEach(() => guardarSesion(sesionDe('GROOMER')))

  it('muestra las citas del día con alertas internas y el aviso de WhatsApp sin enviar', async () => {
    simularApi({
      'GET /sedes': { cuerpo: [{ id: 1, nombre: 'Sede Centro', direccion: 'Calle 1', activa: true, horarios: [] }] },
      [`GET /agenda?fecha=${DIA}`]: { cuerpo: { fecha: DIA, sedeId: 1, citas: [CITA] } },
      'GET /citas/pendientes-recoger?sedeId=1': { cuerpo: [] },
    })
    abrir(`/agenda?fecha=${DIA}`)
    const lista = await screen.findByRole('region', { name: 'Citas del día' })
    expect(within(lista).getByText(/Max/)).toBeInTheDocument()
    const alertas = within(lista).getByRole('list', { name: 'Alertas' })
    expect(within(alertas).getByText('Agresiva')).toBeInTheDocument()
    expect(within(alertas).getByText('WhatsApp sin enviar')).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Sede Centro', selected: true })).toBeInTheDocument()
  })

  it('confirma la recepción y deja enviar a mano el aviso fallido', async () => {
    let estadoPedido: unknown
    simularApi({
      'GET /citas/40/ficha': { cuerpo: CITA },
      'GET /citas/40/notificaciones': { cuerpo: [AVISO] },
      'POST /citas/40/transiciones': (cuerpo) => {
        estadoPedido = cuerpo
        return { cuerpo: { ...CITA, estado: 'RECIBIDA', horaLlegada: `${DIA}T08:05:00-05:00` } }
      },
      'GET /notificaciones/9/enlace-manual': { cuerpo: { enlace: 'https://wa.me/573001234567?text=Hola' } },
    })
    const persona = userEvent.setup()
    abrir('/agenda/citas/40')
    expect(await screen.findByText('Le dan miedo las tijeras')).toBeInTheDocument()
    expect(screen.getByText('Moña azul')).toBeInTheDocument()

    await persona.click(screen.getByRole('button', { name: 'Confirmar recepción' }))
    expect(estadoPedido).toEqual({ estado: 'RECIBIDA' })
    expect(await screen.findByRole('button', { name: 'Iniciar atención' })).toBeInTheDocument()

    await persona.click(await screen.findByRole('button', { name: 'Enviar por WhatsApp' }))
    expect(await screen.findByRole('link', { name: 'Abrir WhatsApp' })).toHaveAttribute('href', 'https://wa.me/573001234567?text=Hola')
  })
})

describe('HU-8: filtro de periodo de la agenda', () => {
  beforeEach(() => guardarSesion(sesionDe('GROOMER')))

  it('pide un rango de fechas y agrupa las citas por día', async () => {
    const otra = { ...CITA, id: 41, inicio: '2027-01-19T08:00:00-05:00', mascota: { ...CITA.mascota, id: 6, nombre: 'Luna' } }
    simularApi({
      'GET /sedes': { cuerpo: [] },
      [`GET /agenda?fecha=${DIA}&hasta=2027-01-19`]: { cuerpo: { fecha: DIA, sedeId: null, citas: [CITA, otra] } },
      'GET /citas/pendientes-recoger': { cuerpo: [] },
    })
    abrir(`/agenda?fecha=${DIA}&hasta=2027-01-19`)
    const lista = await screen.findByRole('region', { name: 'Citas del periodo' })
    expect(within(lista).getAllByRole('heading')).toHaveLength(2)
    expect(within(lista).getByText('Luna')).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Filtro: Rango' }))
    for (const nombre of ['Hoy', 'Mañana', 'Esta semana', 'Próxima semana']) {
      expect(screen.getByRole('button', { name: nombre })).toBeInTheDocument()
    }
  })
})
