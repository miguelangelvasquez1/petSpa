import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

// Valores ficticios: precios, duraciones y horarios reales están pendientes de definir por el negocio.
const MAX = {
  id: 5, clienteId: 2, nombre: 'Max', raza: 'Poodle', tamano: 'PEQUENO', fechaNacimiento: null,
  vacunacionVence: null, desparasitacionVence: null, notas: null, tieneFoto: false, tieneCarnet: false,
}
const BANO = {
  id: 3, nombre: 'Baño', descripcion: null, activo: true,
  tarifas: [{ tamano: 'PEQUENO', duracionMin: 60, valor: 1000 }, { tamano: 'MEDIANO', duracionMin: null, valor: null },
    { tamano: 'GRANDE', duracionMin: null, valor: null }],
}
const CORTE = { ...BANO, id: 4, nombre: 'Corte', tarifas: [{ tamano: 'PEQUENO', duracionMin: null, valor: null }] }
const SEDE = { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1', activa: true, horarios: [] }
const DIA = '2027-01-18'
const OCHO = `${DIA}T08:00:00-05:00`
const NUEVE = `${DIA}T09:00:00-05:00`
const BASE = '/disponibilidad?mascotaId=5&servicioIds=3&sedeId=1'
const CITA = {
  id: 40, codigo: 'PS-7K3M', estado: 'CONFIRMADA', canal: 'EN_LINEA', mascota: { id: 5, nombre: 'Max' },
  sede: { id: 1, nombre: 'Sede Centro', direccion: 'Calle 1' }, inicio: OCHO, fin: NUEVE, horaEstimadaRecogida: NUEVE,
  valorTotal: 1000, indicaciones: 'Moña azul', servicios: [{ id: 3, nombre: 'Baño', duracionMin: 60, valor: 1000 }],
}

async function hastaConfirmar(persona: ReturnType<typeof userEvent.setup>, indicaciones?: string) {
  await persona.click(await screen.findByRole('button', { name: /Max/ }))
  const corte = screen.queryByRole('checkbox', { name: /Corte/ })
  if (corte) expect(corte).toBeDisabled()
  await persona.click(screen.getByRole('checkbox', { name: /Baño/ }))
  await persona.click(screen.getByRole('button', { name: 'Continuar' }))
  await persona.click(await screen.findByRole('button', { name: /Sede Centro/ }))
  await persona.click(await screen.findByRole('button', { name: /18 de ene/ }))
  await persona.click(await screen.findByRole('button', { name: /8:00/ }))
  await persona.click(screen.getByRole('button', { name: 'Continuar' }))
  if (indicaciones) await persona.type(screen.getByLabelText(/qué quieres que le hagamos/i), indicaciones)
}

describe('HU-5 y HU-16: agendar una cita', () => {
  beforeEach(() => guardarSesion(sesionDe('CLIENTE')))

  it('reserva sin elegir trabajador, con indicaciones, y muestra el resumen confirmado', async () => {
    let enviado: unknown
    simularApi({
      'GET /mascotas': { cuerpo: [MAX] },
      'GET /servicios': { cuerpo: [BANO, CORTE] },
      'GET /sedes': { cuerpo: [SEDE] },
      [`GET ${BASE}`]: { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: [DIA], franjas: null } },
      [`GET ${BASE}&fecha=${DIA}`]: { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: null, franjas: [OCHO] } },
      'POST /citas': (cuerpo) => {
        enviado = cuerpo
        return { estado: 201, cuerpo: CITA }
      },
      'GET /citas/40': { cuerpo: CITA },
    })
    const persona = userEvent.setup()
    abrir('/agendar')
    await hastaConfirmar(persona, 'Moña azul')
    await persona.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByText('Moña azul')).toBeInTheDocument()
    await persona.click(screen.getByRole('button', { name: 'Confirmar cita' }))

    expect(await screen.findByText(/quedó confirmada/)).toBeInTheDocument()
    expect(screen.getByText('PS-7K3M')).toBeInTheDocument()
    expect(enviado).toEqual({ mascotaId: 5, servicioIds: [3], sedeId: 1, inicio: OCHO, indicaciones: 'Moña azul' })
  })

  it('si otra persona tomó la franja, avisa y vuelve a mostrar las horas libres', async () => {
    let consultas = 0
    simularApi({
      'GET /mascotas': { cuerpo: [MAX] },
      'GET /servicios': { cuerpo: [BANO] },
      'GET /sedes': { cuerpo: [SEDE] },
      [`GET ${BASE}`]: { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: [DIA], franjas: null } },
      [`GET ${BASE}&fecha=${DIA}`]: () => {
        consultas += 1
        return { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: null, franjas: consultas === 1 ? [OCHO] : [NUEVE] } }
      },
      'POST /citas': { estado: 409, cuerpo: { codigo: 'FRANJA_NO_DISPONIBLE', detail: 'Esa hora ya no está disponible.' } },
    })
    const persona = userEvent.setup()
    abrir('/agendar')
    await hastaConfirmar(persona)
    await persona.click(screen.getByRole('button', { name: 'Continuar' }))
    await persona.click(screen.getByRole('button', { name: 'Confirmar cita' }))
    expect(await screen.findByText('Esa hora ya no está disponible.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /9:00/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /8:00/ })).not.toBeInTheDocument()
  })

  it('sin indicaciones la cita muestra "Sin indicaciones"', async () => {
    simularApi({ 'GET /citas/40': { cuerpo: { ...CITA, indicaciones: null } } })
    abrir('/citas/40')
    expect(await screen.findByText('Sin indicaciones')).toBeInTheDocument()
  })
})

describe('HU-6: el groomer agenda a nombre del cliente', () => {
  beforeEach(() => guardarSesion(sesionDe('GROOMER')))

  it('exige indicar si llegó por WhatsApp o en el local y lo envía', async () => {
    let enviado: unknown
    simularApi({
      'GET /mascotas?clienteId=2': { cuerpo: [MAX] },
      'GET /servicios': { cuerpo: [BANO] },
      'GET /sedes': { cuerpo: [SEDE] },
      [`GET ${BASE}`]: { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: [DIA], franjas: null } },
      [`GET ${BASE}&fecha=${DIA}`]: { cuerpo: { duracionMin: 60, valorTotal: 1000, dias: null, franjas: [OCHO] } },
      'POST /citas': (cuerpo) => {
        enviado = cuerpo
        return { estado: 201, cuerpo: { ...CITA, canal: 'WHATSAPP' } }
      },
      'GET /citas/40': { cuerpo: { ...CITA, canal: 'WHATSAPP' } },
    })
    const persona = userEvent.setup()
    abrir('/clientes/2/agendar')
    await hastaConfirmar(persona)
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    await persona.click(screen.getByRole('radio', { name: 'Por WhatsApp' }))
    await persona.click(screen.getByRole('button', { name: 'Continuar' }))
    await persona.click(screen.getByRole('button', { name: 'Confirmar cita' }))
    expect(await screen.findByText('PS-7K3M')).toBeInTheDocument()
    expect(enviado).toMatchObject({ mascotaId: 5, canal: 'WHATSAPP', indicaciones: null })
  })
})
