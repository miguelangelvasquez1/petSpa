import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock, Pencil, Plus, Power, Scissors } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Servicio } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, Cargando, Chip, Encabezado, EstadoVacio, FalloCarga, Tarjeta } from '../../components/ui'
import { pesos, textoTamano } from '../../lib/formato'

export function ListaServicios() {
  const { data, error, refetch } = useQuery({ queryKey: ['servicios', 'todos'], queryFn: () => api.servicios(true) })
  return (
    <div className="max-w-5xl">
      <Encabezado titulo="Servicios y tarifas">
        <BotonEnlace to="/admin/servicios/nuevo" icono={Plus}><span className="sr-only">+ </span>Servicio</BotonEnlace>
      </Encabezado>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length > 0 ? <div className="grid gap-4 md:grid-cols-2">{data.map((s) => <Fila key={s.id} servicio={s} />)}</div>
            : (
              <EstadoVacio icono={Scissors} titulo="Aún no hay servicios.">
                Crea el primero para poder agendar citas.
              </EstadoVacio>
            )}
    </div>
  )
}

function Fila({ servicio: s }: { servicio: Servicio }) {
  const consultas = useQueryClient()
  const cambiar = useMutation({
    mutationFn: () => api.cambiarEstadoServicio(s.id, !s.activo),
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['servicios'] }),
  })
  return (
    <Tarjeta className={`flex flex-col gap-3 ${s.activo ? '' : 'bg-fondo'}`}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primario-50 text-primario-700">
          <Scissors aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 flex-1 font-titulo text-lg font-bold wrap-break-word text-tinta">{s.nombre}</h2>
            <Chip tono={s.activo ? 'exito' : 'neutro'}>{s.activo ? 'Activo' : 'Inactivo'}</Chip>
          </div>
          {s.descripcion && <p className="mt-1 text-sm text-tinta-suave">{s.descripcion}</p>}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm min-[400px]:grid-cols-3">
        {s.tarifas.map((t) => (
          <div key={t.tamano} className="grid content-start gap-1 rounded-control border border-borde bg-fondo px-2 py-2 sm:px-3">
            <dt className="text-xs font-semibold tracking-wide text-tinta-suave uppercase">{textoTamano(t.tamano)}</dt>
            <dd className="tabular-nums">
              {t.valor === null ? <Chip tono="alerta">Pendiente</Chip> : (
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
      {cambiar.isError && <Aviso tono="error">{mensajeDe(cambiar.error)}</Aviso>}
      <div className="mt-auto flex flex-wrap gap-2 border-t border-borde pt-3">
        <BotonEnlace variante="secundario" icono={Pencil} to={`/admin/servicios/${s.id}`}>Editar</BotonEnlace>
        <Boton variante={s.activo ? 'fantasma' : 'secundario'} icono={Power} cargando={cambiar.isPending} onClick={() => cambiar.mutate()}>
          {s.activo ? 'Desactivar' : 'Activar'}
        </Boton>
      </div>
    </Tarjeta>
  )
}
