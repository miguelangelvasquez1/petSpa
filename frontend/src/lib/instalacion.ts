import { useSyncExternalStore } from 'react'

/** Evento de Chromium (Android, Windows…) que permite abrir el diálogo de instalación. No está en los tipos del DOM. */
interface EventoInstalar extends Event {
  prompt: () => Promise<void>
}

export type Instalacion = 'boton' | 'ios' | null

let evento: EventoInstalar | null = null
const oyentes = new Set<() => void>()

function cambiar(nuevo: EventoInstalar | null) {
  evento = nuevo
  oyentes.forEach((avisar) => avisar())
}

// Se escucha al cargar la app (main.tsx importa este archivo): el evento llega una sola vez y muy pronto.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  cambiar(e as EventoInstalar)
})
window.addEventListener('appinstalled', () => cambiar(null))

function yaInstalada() {
  return window.matchMedia?.('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true)
}

/** El iPad se presenta como Mac; se reconoce por la pantalla táctil. */
function esIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
}

function comoInstalar(): Instalacion {
  if (yaInstalada()) return null
  return evento ? 'boton' : esIos() ? 'ios' : null
}

/** Cómo se instala la app en este dispositivo; `null` si ya está instalada o el navegador no lo permite. */
export function useInstalacion(): Instalacion {
  return useSyncExternalStore((oyente) => {
    oyentes.add(oyente)
    return () => {
      oyentes.delete(oyente)
    }
  }, comoInstalar)
}

export async function instalar() {
  const pendiente = evento
  // El evento sirve una sola vez; si la persona cancela, el navegador envía otro más adelante.
  cambiar(null)
  await pendiente?.prompt()
}
