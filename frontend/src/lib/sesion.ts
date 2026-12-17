import { useSyncExternalStore } from 'react'
import type { Sesion } from '../api/tipos'

// La sesión vive en memoria y en localStorage, para que la app instalada no pida ingresar cada vez que se abre.
// Lo que compensa la exposición a XSS: la CSP (render.yaml), la duración por rol y que el servidor puede anular el token.
const CLAVE = 'petspa.sesion'

function leerGuardada(): Sesion | null {
  try {
    const texto = localStorage.getItem(CLAVE)
    const sesion = texto ? (JSON.parse(texto) as Sesion) : null
    return sesion && new Date(sesion.expiraEn) > new Date() ? sesion : null
  } catch {
    return null
  }
}

let actual = leerGuardada()
const oyentes = new Set<() => void>()

export function obtenerSesion(): Sesion | null {
  return actual
}

export function guardarSesion(sesion: Sesion | null) {
  actual = sesion
  if (sesion) localStorage.setItem(CLAVE, JSON.stringify(sesion))
  else localStorage.removeItem(CLAVE)
  oyentes.forEach((avisar) => avisar())
}

// Ingresar o salir en otra pestaña se refleja aquí (clave nula: se borró todo el almacenamiento).
window.addEventListener('storage', (evento) => {
  if (evento.key !== CLAVE && evento.key !== null) return
  const nueva = leerGuardada()
  if (nueva?.token === actual?.token) return
  actual = nueva
  oyentes.forEach((avisar) => avisar())
})

export function alCambiarSesion(oyente: () => void) {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

export function useSesion() {
  return useSyncExternalStore(alCambiarSesion, obtenerSesion)
}
