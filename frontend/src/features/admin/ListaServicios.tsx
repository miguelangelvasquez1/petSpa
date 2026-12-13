import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Servicio } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, Cargando, Chip, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { pesos, textoTamano } from '../../lib/formato'

export function ListaServicios() {
  const { data, error, refetch } = useQuery({ queryKey: ['servicios', 'todos'], queryFn: () => api.servicios(true) })
  return (
    <>
      <Encabezado titulo="Servicios y tarifas"><BotonEnlace to="/admin/servicios/nuevo">+ Servicio</BotonEnlace></Encabezado>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length > 0 ? <div className="grid gap-3">{data.map((s) => <Fila key={s.id} servicio={s} />)}</div>
            : <Tarjeta className="py-10 text-center text-slate-600">Aún no hay servicios. Crea el primero para poder agendar citas.</Tarjeta>}
    </>
  )
}

function Fila({ servicio: s }: { servicio: Servicio }) {
  const consultas = useQueryClient()
  const cambiar = useMutation({
    mutationFn: () => api.cambiarEstadoServicio(s.id, !s.activo),
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['servicios'] }),
  })
  return (
    <Tarjeta className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 flex-1 font-semibold break-words">{s.nombre}</h2>
        <Chip tono={s.activo ? 'exito' : 'neutro'}>{s.activo ? 'Activo' : 'Inactivo'}</Chip>
      </div>
      {s.descripcion && <p className="text-sm text-slate-600">{s.descripcion}</p>}
      <dl className="grid grid-cols-3 gap-2 text-sm">
        {s.tarifas.map((t) => (
          <div key={t.tamano}>
            <dt className="text-slate-600">{textoTamano(t.tamano)}</dt>
            <dd className="tabular-nums">
              {t.valor === null ? <Chip tono="alerta">Pendiente</Chip> : <>{pesos(t.valor)}<br />{t.duracionMin} min</>}
            </dd>
          </div>
        ))}
      </dl>
      {cambiar.isError && <Aviso tono="error">{mensajeDe(cambiar.error)}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <BotonEnlace variante="secundario" to={`/admin/servicios/${s.id}`}>Editar</BotonEnlace>
        <Boton variante="secundario" disabled={cambiar.isPending} onClick={() => cambiar.mutate()}>{s.activo ? 'Desactivar' : 'Activar'}</Boton>
      </div>
    </Tarjeta>
  )
}
