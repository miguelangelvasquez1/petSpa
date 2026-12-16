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
    expect(screen.getByText('Elige la raza')).toBeInTheDocument()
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
    await persona.selectOptions(screen.getByLabelText(/^raza/i), 'Poodle miniatura')
    await persona.click(screen.getByRole('radio', { name: /pequeño/i }))
    await persona.upload(screen.getByLabelText(/foto de la mascota/i), new File(['x'], 'foto.jpg', { type: 'image/jpeg' }))
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('heading', { name: 'Max' })).toBeInTheDocument()
    expect(screen.getByText(/no pudimos guardar la foto de la mascota/i)).toBeInTheDocument()
    expect(red.mock.calls.filter(([, o]) => o.method === 'POST')).toHaveLength(1)
  })

  it('recomienda el tamaño según la raza y advierte si el elegido no coincide', async () => {
    simularApi({})
    const persona = userEvent.setup()
    abrir('/mascotas/nueva')
    expect(screen.getByText(/no recibimos gatos ni mascotas bravas/i)).toBeInTheDocument()
    await persona.selectOptions(screen.getByLabelText(/^raza/i), 'Labrador retriever')
    expect(screen.getByText(/suele pesar entre 25 y 36 kg: tamaño mediano o grande/i)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /grande.*recomendado/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^mini.*/i }).closest('label')).not.toHaveTextContent('Recomendado')

    await persona.click(screen.getByRole('radio', { name: /^mini/i }))
    expect(screen.getByText(/elegiste mini \/ toy, pero esta raza suele ser mediano o grande/i)).toBeInTheDocument()
    await persona.click(screen.getByRole('radio', { name: /^grande/i }))
    expect(screen.queryByText(/elegiste/i)).not.toBeInTheDocument()
    expect(screen.getByText(/se cobra la tarifa del tamaño que corresponde/i)).toBeInTheDocument()
  })

  it('a un cachorro le pide elegir por su peso de hoy, sin marcar recomendados', async () => {
    simularApi({})
    const persona = userEvent.setup()
    abrir('/mascotas/nueva')
    await persona.selectOptions(screen.getByLabelText(/^raza/i), 'Labrador retriever')
    const hace4Meses = new Date(Date.now() - 125 * 86_400_000).toISOString().slice(0, 10)
    await persona.type(screen.getByLabelText(/fecha de nacimiento/i), hace4Meses)
    expect(await screen.findByText(/todavía está creciendo/i)).toBeInTheDocument()
    expect(screen.queryByText('Recomendado')).not.toBeInTheDocument()
  })

  it('con «Otra raza» pide escribirla y la envía como texto', async () => {
    let enviado: unknown
    simularApi({
      'POST /mascotas': (cuerpo) => {
        enviado = cuerpo
        return { estado: 201, cuerpo: { ...MAX, raza: 'Pastor de Brie' } }
      },
      'GET /mascotas/7': { cuerpo: { ...MAX, raza: 'Pastor de Brie' } },
    })
    const persona = userEvent.setup()
    abrir('/mascotas/nueva')
    await persona.type(screen.getByLabelText(/^nombre/i), 'Max')
    await persona.selectOptions(screen.getByLabelText(/^raza/i), '__otra__')
    await persona.click(screen.getByRole('radio', { name: /^grande/i }))
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe la raza')).toBeInTheDocument()
    await persona.type(screen.getByLabelText(/cuál raza/i), 'Pastor de Brie')
    await persona.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('heading', { name: 'Max' })).toBeInTheDocument()
    expect(enviado).toMatchObject({ raza: 'Pastor de Brie', tamano: 'GRANDE' })
    expect(enviado).not.toHaveProperty('razaOtra')
  })
})
