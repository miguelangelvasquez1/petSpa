import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import type { Rol, Sesion } from '../api/tipos'
import App from '../App'
import { crearQueryClient } from '../lib/consultas'

export function abrir(ruta: string) {
  return render(
    <QueryClientProvider client={crearQueryClient()}>
      <MemoryRouter initialEntries={[ruta]}><App /></MemoryRouter>
    </QueryClientProvider>,
  )
}

export const sesionDe = (rol: Rol): Sesion => ({
  token: 'token-de-prueba',
  expiraEn: '2999-01-01T00:00:00-05:00',
  usuario: { id: 1, email: 'laura@example.com', rol, nombre: rol === 'CLIENTE' ? 'Laura Gómez' : null },
})

type Respuesta = { estado?: number; cuerpo?: unknown }

/** Reemplaza la red: cada clave es "MÉTODO /ruta" (sin /api/v1). Una ruta no prevista hace fallar la prueba. */
export function simularApi(respuestas: Record<string, Respuesta | ((cuerpo: unknown) => Respuesta)>) {
  const red = vi.fn(async (url: string, opciones: RequestInit) => {
    const clave = `${opciones.method} ${url.split('/api/v1')[1]}`
    const respuesta = respuestas[clave]
    if (!respuesta) throw new Error(`Petición no prevista: ${clave}`)
    const cuerpo = typeof opciones.body === 'string' ? JSON.parse(opciones.body) : opciones.body
    const { estado = 200, cuerpo: salida } = typeof respuesta === 'function' ? respuesta(cuerpo) : respuesta
    return new Response(salida === undefined ? null : JSON.stringify(salida), { status: estado })
  })
  vi.stubGlobal('fetch', red)
  return red
}
