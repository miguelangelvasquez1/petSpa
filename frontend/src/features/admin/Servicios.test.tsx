import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

// Valores ficticios.
const SERVICIO = {
  id: 3, nombre: 'Baño + corte', descripcion: null, activo: true,
  tarifas: [
    { tamano: 'PEQUENO', duracionMin: 11, valor: 1000 },
    { tamano: 'MEDIANO', duracionMin: null, valor: null },
    { tamano: 'GRANDE', duracionMin: 33, valor: 3000 },
  ],
}

describe('HU-3: catálogo de servicios', () => {
  beforeEach(() => guardarSesion(sesionDe('ADMIN')))

  it('muestra como pendiente la tarifa sin definir', async () => {
    simularApi({ 'GET /servicios?incluirInactivos=true': { cuerpo: [SERVICIO] } })
    abrir('/admin/servicios')
    expect(await screen.findByText('Baño + corte')).toBeInTheDocument()
    expect(screen.getAllByText('Pendiente')).toHaveLength(1)
  })

  it('no propone valores, exige duración y precio juntos, y omite los tamaños vacíos', async () => {
    let enviado: unknown
    simularApi({
      'POST /servicios': (cuerpo) => {
        enviado = cuerpo
        return { estado: 201, cuerpo: SERVICIO }
      },
      'GET /servicios?incluirInactivos=true': { cuerpo: [SERVICIO] },
    })
    const persona = userEvent.setup()
    abrir('/admin/servicios/nuevo')
    await persona.type(screen.getByLabelText(/nombre/i), 'Baño + corte')
    const pequeno = within(screen.getByRole('group', { name: /^Pequeño ·/ }))
    expect(pequeno.getByLabelText(/duración/i)).toHaveValue('')
    await persona.type(pequeno.getByLabelText(/duración/i), '11')
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Falta el precio')).toBeInTheDocument()

    await persona.type(pequeno.getByLabelText(/precio/i), '1000')
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('heading', { name: 'Servicios y tarifas' })).toBeInTheDocument()
    expect(enviado).toEqual({
      nombre: 'Baño + corte', descripcion: null, tarifas: [{ tamano: 'PEQUENO', duracionMin: 11, valor: 1000 }],
    })
  })
})
