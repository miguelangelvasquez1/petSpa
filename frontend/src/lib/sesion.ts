import { useSyncExternalStore } from 'react'
import type { Sesion } from '../api/tipos'

// La sesión vive en memoria y en sessionStorage, no en localStorage, para reducir la exposición a XSS (ADR-6).
const CLAVE = 'petspa.sesion'

function leerGuardada(): Sesion | null {
  try {
    const texto = sessionStorage.getItem(CLAVE)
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
  if (sesion) sessionStorage.setItem(CLAVE, JSON.stringify(sesion))
  else sessionStorage.removeItem(CLAVE)
  oyentes.forEach((avisar) => avisar())
}

export function alCambiarSesion(oyente: () => void) {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

export function useSesion() {
  return useSyncExternalStore(alCambiarSesion, obtenerSesion)
}
