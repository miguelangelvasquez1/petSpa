import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

async function llenar() {
  const persona = userEvent.setup()
  await persona.type(screen.getByLabelText(/nombre completo/i), 'Laura Gómez')
  await persona.type(screen.getByLabelText(/celular/i), '300 123 4567')
  await persona.type(screen.getByLabelText(/correo/i), 'laura@example.com')
  await persona.type(screen.getByLabelText(/^contraseña/i), 'clave-segura')
  return persona
}
const boton = () => screen.getByRole('button', { name: 'Crear cuenta' })

describe('HU-1: registro', () => {
  it('el botón del ojo muestra y oculta la contraseña', async () => {
    simularApi({})
    abrir('/registro')
    const persona = await llenar()
    const campo = screen.getByLabelText(/^contraseña/i)
    expect(campo).toHaveAttribute('type', 'password')
    await persona.click(screen.getByRole('button', { name: 'Ver contraseña' }))
    expect(campo).toHaveAttribute('type', 'text')
    await persona.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(campo).toHaveAttribute('type', 'password')
  })

  it('CP-4: no deja crear la cuenta sin aceptar la política', async () => {
    const red = simularApi({})
    abrir('/registro')
    const persona = await llenar()
    expect(screen.getByRole('checkbox', { name: /política/i })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /términos/i })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /whatsapp/i })).not.toBeChecked()
    expect(boton()).toBeDisabled()
    await persona.click(screen.getByRole('checkbox', { name: /política/i }))
    expect(boton()).toBeDisabled() // falta aceptar los términos
    await persona.click(boton())
    expect(red).not.toHaveBeenCalled()
  })

  it('crea la cuenta con el celular normalizado y deja la sesión iniciada', async () => {
    let enviado: unknown
    simularApi({
      'POST /auth/registro': (cuerpo) => {
        enviado = cuerpo
        return { estado: 201, cuerpo: sesionDe('CLIENTE') }
      },
      'GET /servicios': { cuerpo: [] },
    })
    abrir('/registro')
    const persona = await llenar()
    await persona.click(screen.getByRole('checkbox', { name: /política/i }))
    await persona.click(screen.getByRole('checkbox', { name: /términos/i }))
    await persona.click(boton())
    expect(await screen.findByRole('heading', { name: 'Hola, Laura' })).toBeInTheDocument()
    expect(enviado).toMatchObject({ telefono: '+573001234567', aceptaPolitica: true, aceptaWhatsapp: false })
  })

  it('si el correo ya existe lo indica y ofrece recuperar la contraseña', async () => {
    simularApi({
      'POST /auth/registro': { estado: 409, cuerpo: { codigo: 'CORREO_YA_REGISTRADO', detail: 'Ya existe una cuenta con ese correo.' } },
    })
    abrir('/registro')
    const persona = await llenar()
    await persona.click(screen.getByRole('checkbox', { name: /política/i }))
    await persona.click(screen.getByRole('checkbox', { name: /términos/i }))
    await persona.click(boton())
    expect(await screen.findByText(/ya existe una cuenta/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Recuperar contraseña' })).toHaveAttribute('href', '/recuperar')
  })
})
