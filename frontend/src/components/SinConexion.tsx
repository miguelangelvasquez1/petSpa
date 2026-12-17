import { WifiOff } from 'lucide-react'
import { useSyncExternalStore } from 'react'

function alCambiarRed(avisar: () => void) {
  window.addEventListener('online', avisar)
  window.addEventListener('offline', avisar)
  return () => {
    window.removeEventListener('online', avisar)
    window.removeEventListener('offline', avisar)
  }
}

/** Franja fija mientras no hay internet: la app instalada abre igual, pero los datos no se guardan en el dispositivo. */
export function SinConexion() {
  const enLinea = useSyncExternalStore(alCambiarRed, () => navigator.onLine)
  if (enLinea) return null
  return (
    <p role="status" className="sticky top-0 z-20 flex items-center justify-center gap-2 border-b border-alerta-200 bg-alerta-100 px-4 py-2 text-sm font-medium text-alerta-800">
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      Sin conexión a internet. Los datos se actualizarán cuando vuelva.
    </p>
  )
}
