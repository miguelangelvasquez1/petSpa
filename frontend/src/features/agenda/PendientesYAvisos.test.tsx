import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

// Valores ficticios: precios, duraciones, horarios y plazos reales están pendientes de definir por el negocio.
const DIA = '2999-01-18'
const PENDIENTE = {
  id: 41, codigo: 'PS-AAAA', mascota: { id: 5, nombre: 'Max' },
  cliente: { id: 2, nombre: 'Laura Gómez', telefono: '+573001234567', propietarioComplicado: false },
  sede: { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1' }, horaLista: `${DIA}T09:00:00-05:00`,
  minutosEsperando: 75, venceEn: `${DIA}T09:30:00-05:00`, plazoVencido: true,
}
const CANCELADA = {
  id: 40, codigo: 'PS-7K3M', estado: 'CANCELADA', canal: 'EN_LINEA',
  cliente: { id: 2, nombre: 'Laura Gómez', telefono: '+573001234567', propietarioComplicado: false },
  mascota: {
    id: 5, nombre: 'Max', raza: 'Poodle', tamano: 'PEQUENO', fechaNacimiento: null, notas: null, tieneFoto: false,
    vacunacionVence: null, vacunacionVencida: false, desparasitacionVence: null, desparasitacionVencida: false,
    agresiva: false, noAdmitir: false,
  },
  sede: { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1' }, groomer: null,
  inicio: `${DIA}T08:00:00-05:00`, fin: `${DIA}T09:00:00-05:00`, horaEstimadaRecogida: `${DIA}T09:00:00-05:00`,
  horaLlegada: null, horaLista: null, horaEntrega: null, valorTotal: 1000, indicaciones: null,
  motivoCancelacion: 'Viaje', servicios: [{ id: 3, nombre: 'Baño', duracionMin: 60, valor: 1000 }], llegadaTarde: null,
  avisosFallidos: [],
}
const CANDIDATO = {
  citaId: 50, codigo: 'PS-BBBB', inicio: `${DIA}T10:00:00-05:00`, mascota: 'Luna', cliente: 'Pedro Ruiz',
  telefono: '+573009876543', yaAvisado: false, tieneCanal: true,
}

describe('HU-13 y HU-14: recogidas pendientes y avisos a los clientes agendados', () => {
  beforeEach(() => guardarSesion(sesionDe('GROOMER')))

  it('HU-13: muestra las pendientes con el tiempo de espera, resalta el plazo vencido y registra la entrega', async () => {
    let entregada: unknown
    simularApi({
      'GET /sedes': { cuerpo: [] },
      [`GET /agenda?fecha=${DIA}`]: { cuerpo: { fecha: DIA, sedeId: 1, citas: [] } },
      'GET /citas/pendientes-recoger?sedeId=1': { cuerpo: [PENDIENTE] },
      'POST /citas/41/transiciones': (cuerpo) => {
        entregada = cuerpo
        return { cuerpo: {} }
      },
    })
    const persona = userEvent.setup()
    abrir(`/agenda?fecha=${DIA}`)
    const bloque = await screen.findByRole('region', { name: 'Pendientes de recoger (1)' })
    expect(within(bloque).getByText(/esperando 1 h 15 min/)).toBeInTheDocument()
    expect(within(bloque).getByText('Plazo vencido')).toBeInTheDocument()
    await persona.click(within(bloque).getByRole('button', { name: 'Entregada' }))
    expect(entregada).toEqual({ estado: 'ENTREGADA' })
  })

  it('HU-14: en una cita cancelada ofrece la franja a los siguientes clientes del día', async () => {
    let aviso: unknown
    simularApi({
      'GET /citas/40/ficha': { cuerpo: CANCELADA },
      'GET /citas/40/notificaciones': { cuerpo: [] },
      'GET /citas/40/clientes-a-avisar?tipo=ADELANTAR_CITA': { cuerpo: [CANDIDATO] },
      'POST /citas/40/avisar-agendados': (cuerpo) => {
        aviso = cuerpo
        return { cuerpo: { programados: 1, sinCanal: [] } }
      },
    })
    const persona = userEvent.setup()
    abrir('/agenda/citas/40')
    const lista = await screen.findByRole('list', { name: 'Clientes a avisar' })
    expect(within(lista).getByRole('button', { name: /Mover a las 8:00/ })).toBeInTheDocument()
    await persona.click(within(lista).getByRole('checkbox', { name: /Luna · Pedro Ruiz/ }))
    await persona.click(screen.getByRole('button', { name: 'Enviar aviso (1)' }))
    expect(aviso).toEqual({ tipo: 'ADELANTAR_CITA', citaIds: [50] })
    expect(await screen.findByText(/Se programó 1 aviso/)).toBeInTheDocument()
  })
})
