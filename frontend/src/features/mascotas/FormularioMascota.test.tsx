import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Mascota } from '../../api/tipos'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

const MAX: Mascota = {
  id: 7, clienteId: 1, nombre: 'Max', raza: 'French poodle', tamano: 'PEQUENO', fechaNacimiento: null,
  desparasitacionVence: null, temperamento: null, notas: null, tieneFoto: false,
}

describe('HU-2: registrar mis mascotas', () => {
  beforeEach(() => guardarSesion(sesionDe('CLIENTE')))

  it('CP-6: al guardar vacío indica los campos obligatorios y no envía nada', async () => {
    const red = simularApi({})
    abrir('/mascotas/nueva')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe el nombre')).toBeInTheDocument()
    expect(screen.getByText('Escribe la raza')).toBeInTheDocument()
    expect(screen.getByText('Elige el tamaño')).toBeInTheDocument()
    expect(red).not.toHaveBeenCalled()
  })

  it('guarda los datos, sube la foto y, si la imagen falla, lo avisa sin perder la mascota', async () => {
    const red = simularApi({
      'POST /mascotas': { estado: 201, cuerpo: MAX },
      'PUT /mascotas/7/foto': { estado: 400, cuerpo: { codigo: 'VALIDACION', detail: 'El archivo debe ser una imagen.' } },
      'GET /mascotas/7': { cuerpo: MAX },
    })
    const persona = userEvent.setup()
    abrir('/mascotas/nueva')
    await persona.type(screen.getByLabelText(/^nombre/i), 'Max')
    await persona.type(screen.getByLabelText(/raza/i), 'French poodle')
    await persona.selectOptions(screen.getByLabelText(/tamaño/i), 'PEQUENO')
    await persona.upload(screen.getByLabelText(/foto de la mascota/i), new File(['x'], 'foto.jpg', { type: 'image/jpeg' }))
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('heading', { name: 'Max' })).toBeInTheDocument()
    expect(screen.getByText(/no pudimos guardar la foto de la mascota/i)).toBeInTheDocument()
    expect(red.mock.calls.filter(([, o]) => o.method === 'POST')).toHaveLength(1)
  })
})
