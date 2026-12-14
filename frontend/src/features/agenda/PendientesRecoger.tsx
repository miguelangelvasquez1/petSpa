import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { PendienteRecoger } from '../../api/tipos'
import { Aviso, Boton, Chip, Tarjeta } from '../../components/ui'
import { duracion, horaDe, telefonoLegible } from '../../lib/formato'

/**
 * HU-13: mascotas listas que aún no se recogen, con el tiempo desde el aviso. Las de plazo vencido van resaltadas
 * (si el plazo de recogida no está definido, no se resalta ninguna). «Entregada» la saca de la lista.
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
  if (error) return <Aviso tono="error">{mensajeDe(error)}</Aviso>
  if (!data || data.length === 0) return null
  const sinPlazo = data.every((p) => p.plazoVencido === null)

  return (
    <section aria-labelledby="titulo-pendientes" className="mb-4 grid gap-2">
      <h2 id="titulo-pendientes" className="text-lg font-semibold">Pendientes de recoger ({data.length})</h2>
      {sinPlazo && <p className="text-sm text-slate-600">El plazo de recogida no está definido en Configuración: no se marcan los vencidos.</p>}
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
    <li>
      <Tarjeta className={`flex flex-wrap items-center gap-3 ${p.plazoVencido ? 'border-red-400 bg-red-50' : ''}`}>
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            <Link to={`/agenda/citas/${p.id}`} className="hover:underline">{p.mascota.nombre}</Link>
            <span className="font-normal text-slate-600"> · {p.cliente.nombre} · <a className="underline" href={`tel:${p.cliente.telefono}`}>{telefonoLegible(p.cliente.telefono)}</a></span>
          </p>
          <p className="text-sm text-slate-600">
            Lista desde las {horaDe(p.horaLista)} · esperando {duracion(p.minutosEsperando)} · {p.sede.nombre}
          </p>
        </div>
        {p.plazoVencido && <Chip tono="error">Plazo vencido</Chip>}
        <Boton variante="secundario" disabled={entregando} onClick={onEntregar}>Entregada</Boton>
      </Tarjeta>
    </li>
  )
}
