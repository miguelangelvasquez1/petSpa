import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InstalarApp } from './components/InstalarApp'
import { SinConexion } from './components/SinConexion'
import { VersionNueva } from './components/VersionNueva'
import { guardarSesion, obtenerSesion } from './lib/sesion'
import { abrir, sesionDe, simularApi } from './test/utilidades'

const actualizar = vi.hoisted(() => vi.fn())
vi.mock('virtual:pwa-register/react', async () => {
  const { useState } = await import('react')
  return { useRegisterSW: () => ({ needRefresh: useState(true), updateServiceWorker: actualizar }) }
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  fireEvent(window, new Event('appinstalled')) // olvida el evento de instalación de la prueba
})

describe('Sesión persistente', () => {
  it('«Cerrar sesión» sale de inmediato y anula el token en el servidor', async () => {
    const red = simularApi({ 'GET /servicios': { cuerpo: [] }, 'POST /auth/cerrar-sesion': { estado: 204 } })
    guardarSesion(sesionDe('CLIENTE'))
    abrir('/inicio')
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument()
    expect(localStorage.getItem('petspa.sesion')).toBeNull()
    const [, opciones] = red.mock.calls.find(([url]) => url.endsWith('/auth/cerrar-sesion'))!
    expect(opciones).toMatchObject({ method: 'POST', keepalive: true, headers: { Authorization: 'Bearer token-de-prueba' } })
  })

  it('sin internet también sale del dispositivo', async () => {
    simularApi({ 'GET /servicios': { cuerpo: [] } }) // cerrar-sesion no está prevista: falla como un error de red
    guardarSesion(sesionDe('CLIENTE'))
    abrir('/inicio')
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument()
  })

  it('cerrar la sesión en otra pestaña la cierra en esta', () => {
    guardarSesion(sesionDe('CLIENTE'))
    localStorage.removeItem('petspa.sesion')
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'petspa.sesion' })) })
    expect(obtenerSesion()).toBeNull()
  })
})

describe('Instalar la aplicación', () => {
  const permitirInstalar = () => {
    const prompt = vi.fn().mockResolvedValue(undefined)
    act(() => { window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })) })
    return prompt
  }

  it('no aparece si el navegador no lo permite', () => {
    const { container } = render(<InstalarApp />)
    expect(container).toBeEmptyDOMElement()
  })

  it('el botón abre el diálogo del navegador', async () => {
    render(<InstalarApp />)
    const prompt = permitirInstalar()
    await userEvent.click(screen.getByRole('button', { name: 'Instalar' }))
    expect(prompt).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Instalar' })).not.toBeInTheDocument()
  })

  it('«Ahora no» la oculta en este dispositivo', async () => {
    const { unmount } = render(<InstalarApp descartable />)
    permitirInstalar()
    await userEvent.click(screen.getByRole('button', { name: 'Ahora no' }))
    unmount()
    const { container } = render(<InstalarApp descartable />)
    expect(container).toBeEmptyDOMElement()
  })

  it('en iPhone explica los pasos, porque no hay botón', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X)')
    render(<InstalarApp />)
    expect(screen.getByText(/Agregar a inicio/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Avisos de la aplicación', () => {
  it('sin internet muestra la franja y la quita al volver', () => {
    const enLinea = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(<SinConexion />)
    expect(screen.getByRole('status')).toHaveTextContent('Sin conexión a internet')
    enLinea.mockReturnValue(true)
    fireEvent(window, new Event('online'))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('la versión nueva se instala solo cuando la persona lo pide', async () => {
    render(<VersionNueva />)
    expect(actualizar).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
    expect(actualizar).toHaveBeenCalledWith(true)
  })
})
