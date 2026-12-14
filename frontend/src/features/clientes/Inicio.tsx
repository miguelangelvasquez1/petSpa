import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Servicio } from '../../api/tipos'
import { BotonEnlace, Cargando, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { pesos, textoTamano } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

export function Inicio() {
  const nombre = useSesion()?.usuario.nombre?.split(' ')[0]
  const { data, error, refetch } = useQuery({ queryKey: ['servicios', 'activos'], queryFn: () => api.servicios() })
  return (
    <div className="grid gap-4">
      <Encabezado titulo={nombre ? `Hola, ${nombre}` : 'Hola'} />
      <div className="flex flex-wrap gap-2">
        <BotonEnlace to="/agendar">Agendar cita</BotonEnlace>
        <BotonEnlace variante="secundario" to="/mascotas">Ver mis mascotas</BotonEnlace>
      </div>
      <h2 className="text-lg font-semibold">Nuestros servicios</h2>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length > 0 ? data.map((s) => <TarjetaServicio key={s.id} servicio={s} />)
            : <Tarjeta className="text-slate-600">Pronto publicaremos nuestros servicios.</Tarjeta>}
    </div>
  )
}

function TarjetaServicio({ servicio }: { servicio: Servicio }) {
  return (
    <Tarjeta className="grid gap-2">
      <h3 className="font-semibold break-words">{servicio.nombre}</h3>
      {servicio.descripcion && <p className="text-sm text-slate-600">{servicio.descripcion}</p>}
      <dl className="grid gap-1 text-sm">
        {servicio.tarifas.map((t) => (
          <div key={t.tamano} className="flex justify-between gap-4">
            <dt>{textoTamano(t.tamano)}</dt>
            <dd className="tabular-nums">{t.valor === null ? 'Por confirmar' : `${pesos(t.valor)} · ${t.duracionMin} min`}</dd>
          </div>
        ))}
      </dl>
    </Tarjeta>
  )
}
