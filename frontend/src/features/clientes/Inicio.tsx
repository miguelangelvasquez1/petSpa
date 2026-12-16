import { useQuery } from '@tanstack/react-query'
import { CalendarPlus, Clock, PawPrint, Scissors } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Servicio } from '../../api/tipos'
import { BotonEnlace, Cargando, Chip, Encabezado, EstadoVacio, FalloCarga, Tarjeta } from '../../components/ui'
import { pesos, textoTamano } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

// Accesos rápidos: botones grandes, a ancho completo en el celular y en dos columnas desde sm.
const ACCESO = 'min-h-14 w-full text-lg [&>svg]:size-6'

export function Inicio() {
  const nombre = useSesion()?.usuario.nombre?.split(' ')[0]
  const { data, error, refetch } = useQuery({ queryKey: ['servicios', 'activos'], queryFn: () => api.servicios() })
  return (
    <div className="grid max-w-5xl gap-6">
      <section className="rounded-tarjeta border border-borde bg-linear-to-br from-cielo-100 via-cielo-50 to-superficie p-4 shadow-suave sm:p-6
        [&>header]:mb-3">
        <Encabezado titulo={nombre ? `Hola, ${nombre}` : 'Hola'} />
        <div className="grid gap-3 sm:grid-cols-2">
          <BotonEnlace to="/agendar" icono={CalendarPlus} className={ACCESO}>Agendar cita</BotonEnlace>
          <BotonEnlace variante="secundario" to="/mascotas" icono={PawPrint} className={ACCESO}>Ver mis mascotas</BotonEnlace>
        </div>
      </section>
      <section className="grid gap-4" aria-labelledby="titulo-servicios">
        <h2 id="titulo-servicios" className="flex items-center gap-2 font-titulo text-xl font-bold text-tinta">
          <Scissors aria-hidden="true" className="size-5 text-primario-700" />Nuestros servicios
        </h2>
        {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
          : !data ? <Cargando />
            : data.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">{data.map((s) => <TarjetaServicio key={s.id} servicio={s} />)}</div>
            ) : <EstadoVacio icono={Scissors} titulo="Pronto publicaremos nuestros servicios." />}
      </section>
    </div>
  )
}

/** Mismo diseño de tarifas que la lista de servicios del administrador (V-28), sin acciones ni estado. */
function TarjetaServicio({ servicio }: { servicio: Servicio }) {
  return (
    <Tarjeta className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primario-50 text-primario-700">
          <Scissors aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-titulo text-lg font-bold wrap-break-word text-tinta">{servicio.nombre}</h3>
          {servicio.descripcion && <p className="mt-1 text-sm text-tinta-suave">{servicio.descripcion}</p>}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm min-[400px]:grid-cols-3">
        {servicio.tarifas.map((t) => (
          <div key={t.tamano} className="grid content-start gap-1 rounded-control border border-borde bg-fondo px-2 py-2 sm:px-3">
            <dt className="text-xs font-semibold tracking-wide text-tinta-suave uppercase">{textoTamano(t.tamano)}</dt>
            <dd className="tabular-nums">
              {t.valor === null ? <Chip tono="neutro">Por confirmar</Chip> : (
                <>
                  <span className="block font-semibold text-tinta">{pesos(t.valor)}</span>
                  <span className="flex items-center gap-1 text-tinta-suave">
                    <Clock aria-hidden="true" className="size-3.5 shrink-0" />{t.duracionMin} min
                  </span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Tarjeta>
  )
}
