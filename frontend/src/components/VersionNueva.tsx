import { RefreshCw } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Boton } from './ui'

const CADA_HORA = 60 * 60 * 1000

/**
 * Registra el service worker y avisa cuando hay una versión nueva. No se recarga sola, para no borrar un formulario a medias.
 * Una app instalada puede pasar días abierta: por eso se busca la versión nueva cada hora y al volver a ella.
 */
export function VersionNueva() {
  const { needRefresh: [hayNueva, setHayNueva], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, registro) {
      if (!registro) return
      const buscar = () => {
        if (navigator.onLine) registro.update().catch(() => {})
      }
      setInterval(buscar, CADA_HORA)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') buscar()
      })
    },
  })
  if (!hayNueva) return null
  return (
    <div role="status"
      className="fixed inset-x-4 bottom-24 z-20 mx-auto grid max-w-md gap-2 rounded-tarjeta border border-primario-200 bg-superficie p-4 shadow-elevada md:bottom-6">
      <p className="text-sm text-tinta">Hay una versión nueva de la aplicación.</p>
      <div className="flex flex-wrap gap-2">
        <Boton icono={RefreshCw} onClick={() => void updateServiceWorker(true)}>Actualizar</Boton>
        <Boton variante="fantasma" onClick={() => setHayNueva(false)}>Después</Boton>
      </div>
    </div>
  )
}
