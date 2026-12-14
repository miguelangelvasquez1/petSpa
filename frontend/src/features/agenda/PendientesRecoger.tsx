import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { BellRing, CircleAlert, CircleCheckBig, Clock, Info, MapPin, Phone, Timer } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { PendienteRecoger } from '../../api/tipos'
import { Aviso, Boton, Chip } from '../../components/ui'
import { duracion, horaDe, telefonoLegible } from '../../lib/formato'

/**
 * HU-13: mascotas listas que aún no se recogen, con el tiempo desde el aviso. Las de plazo vencido van resaltadas
 * (si el plazo de recogida no está definido, no se resalta ninguna). «Entregada» la saca de la lista.
 * Diseño (V-25, W7): bloque destacado arriba de la agenda, con los minutos de espera a la vista y «Entregada» como acción.
 */
export function PendientesRecoger({ sedeId }: { sedeId?: number }) {
  const consultas = useQueryClient()
  const { data, error } = useQuery({
    queryKey: ['agenda', 'pendientes', sedeId ?? null],
    queryFn: () => api.pendientesRecoger(sedeId),
    refetchInterval: 60_000,
  })
  const entregar = useMutation({
    mutationFn: (id: number) => api.cambiarEstado(id, 'ENTREGADA'),
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['agenda'] }),
  })
  if (error) return <div className="mb-5"><Aviso tono="error">{mensajeDe(error)}</Aviso></div>
  if (!data || data.length === 0) return null
  const sinPlazo = data.every((p) => p.plazoVencido === null)

  return (
    <section aria-labelledby="titulo-pendientes"
      className="mb-5 grid gap-3 rounded-tarjeta border border-exito-200 bg-exito-50 p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-pildora bg-exito-100 text-exito-700">
          <BellRing aria-hidden="true" className="size-5" />
        </span>
        <h2 id="titulo-pendientes" className="font-titulo text-lg font-bold text-exito-900">Pendientes de recoger ({data.length})</h2>
      </div>
      {sinPlazo && (
        <p className="flex items-start gap-1.5 text-sm text-tinta-suave">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          El plazo de recogida no está definido en Configuración: no se marcan los vencidos.
        </p>
      )}
      {entregar.isError && <Aviso tono="error">{mensajeDe(entregar.error)}</Aviso>}
      <ul className="grid gap-2">
        {data.map((p) => <Fila key={p.id} pendiente={p} entregando={entregar.isPending && entregar.variables === p.id}
          onEntregar={() => entregar.mutate(p.id)} />)}
      </ul>
    </section>
  )
}

function Fila({ pendiente: p, entregando, onEntregar }: { pendiente: PendienteRecoger; entregando: boolean; onEntregar: () => void }) {
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-tarjeta border bg-superficie p-3 shadow-suave sm:p-4
      ${p.plazoVencido ? 'border-error-300 ring-1 ring-error-300' : 'border-borde'}`}>
      <div className="grid min-w-0 flex-1 basis-60 gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link to={`/agenda/citas/${p.id}`}
            className="rounded-sm font-titulo text-lg font-bold text-tinta hover:text-primario-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario-600">
            {p.mascota.nombre}
          </Link>
          {p.plazoVencido && <Chip tono="error"><CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />Plazo vencido</Chip>}
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinta-suave">
          <span className="wrap-break-word">{p.cliente.nombre}</span>
          <a href={`tel:${p.cliente.telefono}`}
            className="inline-flex items-center gap-1 rounded-sm font-medium text-primario-700 underline underline-offset-2 hover:text-primario-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario-600">
            <Phone aria-hidden="true" className="size-4 shrink-0" />{telefonoLegible(p.cliente.telefono)}
          </a>
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-tinta-suave">
          <span className={`inline-flex items-center gap-1.5 rounded-pildora px-2.5 py-0.5 font-bold tabular-nums
            ${p.plazoVencido ? 'bg-error-100 text-error-800' : 'bg-exito-100 text-exito-800'}`}>
            <Timer aria-hidden="true" className="size-4 shrink-0" />esperando {duracion(p.minutosEsperando)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden="true" className="size-4 shrink-0" />Lista desde las {horaDe(p.horaLista)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-4 shrink-0" />{p.sede.nombre}
          </span>
        </p>
      </div>
      <Boton icono={CircleCheckBig} cargando={entregando} onClick={onEntregar} className="w-full sm:w-auto">Entregada</Boton>
    </li>
  )
}
