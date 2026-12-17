import { Download, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { instalar, useInstalacion } from '../lib/instalacion'
import { Boton, Tarjeta, TituloSeccion } from './ui'

const CLAVE_OCULTO = 'petspa.instalar-oculto'

/**
 * Invitación a instalar la app. Solo aparece si el dispositivo lo permite y aún no está instalada.
 * `descartable`: lleva «Ahora no», que la oculta en este dispositivo. En Ayuda siempre está disponible.
 */
export function InstalarApp({ descartable = false, className = '' }: { descartable?: boolean; className?: string }) {
  const modo = useInstalacion()
  const [oculto, setOculto] = useState(() => descartable && localStorage.getItem(CLAVE_OCULTO) !== null)
  if (!modo || oculto) return null

  function ocultar() {
    localStorage.setItem(CLAVE_OCULTO, '1')
    setOculto(true)
  }

  return (
    <Tarjeta tono="marca" className={`grid gap-2 ${className}`}>
      <TituloSeccion icono={Smartphone} pequeno>Instala la aplicación</TituloSeccion>
      <p className="text-sm text-tinta-suave">
        {modo === 'boton'
          ? 'Ábrela desde tu pantalla de inicio, como cualquier otra aplicación. Casi no ocupa espacio.'
          : 'En Safari, toca el botón Compartir y elige «Agregar a inicio». Luego ábrela desde el ícono e ingresa con tu cuenta.'}
      </p>
      {(modo === 'boton' || descartable) && (
        <div className="flex flex-wrap gap-2">
          {modo === 'boton' && <Boton icono={Download} onClick={() => void instalar()}>Instalar</Boton>}
          {descartable && <Boton variante="fantasma" onClick={ocultar}>Ahora no</Boton>}
        </div>
      )}
    </Tarjeta>
  )
}
