import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { guardarSesion } from './lib/sesion'
import { abrir, sesionDe, simularApi } from './test/utilidades'

describe('CP-5: navegación por rol', () => {
  it('sin sesión lleva al inicio de sesión', () => {
    abrir('/mascotas')
    expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeInTheDocument()
  })

  it('un cliente que abre una pantalla del administrador vuelve a su inicio', async () => {
    simularApi({ 'GET /servicios': { cuerpo: [] } })
    guardarSesion(sesionDe('CLIENTE'))
    abrir('/admin/servicios')
    expect(await screen.findByRole('heading', { name: 'Hola, Laura' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /clientes/i })).not.toBeInTheDocument()
  })

  it('si la API responde 401 (token vencido) se vuelve a pedir el inicio de sesión', async () => {
    simularApi({ 'GET /mascotas': { estado: 401, cuerpo: { codigo: 'NO_AUTENTICADO', detail: 'Inicia sesión' } } })
    guardarSesion(sesionDe('CLIENTE'))
    abrir('/mascotas')
    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument()
    expect(localStorage.getItem('petspa.sesion')).toBeNull()
  })
})
