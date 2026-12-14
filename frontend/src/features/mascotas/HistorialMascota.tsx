import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Historial, Mascota, Observacion } from '../../api/tipos'
import { Aviso, Cargando, Casilla, Chip, Tarjeta } from '../../components/ui'
import { ESTADOS_CITA, diaDe, horaDe, pesos } from '../../lib/formato'
import { NuevaObservacion } from './NuevaObservacion'

const fechaHora = (iso: string) => `${diaDe(iso)}, ${horaDe(iso)}`

/** HU-18: marcar o quitar alertas internas. Cada cambio queda con fecha y autor. Solo personal. */
export function AlertasInternas({ mascota: m }: { mascota: Mascota }) {
  const consultas = useQueryClient()
  const marcar = useMutation({
    mutationFn: (alertas: { agresiva?: boolean; noAdmitir?: boolean }) => api.marcarAlertas(m.id, alertas),
    onSuccess: async (nueva) => {
      consultas.setQueryData(['mascotas', m.id], nueva)
      await consultas.invalidateQueries({ queryKey: ['historial', m.id] })
      await consultas.invalidateQueries({ queryKey: ['agenda'], refetchType: 'none' })
    },
  })
  return (
    <Tarjeta className="grid gap-1">
      <h2 className="font-semibold">Alertas internas</h2>
      <p className="text-sm text-slate-600">Solo las ve el personal. «No admitir» impide que el dueño la agende en línea.</p>
      <Casilla checked={m.agresiva ?? false} disabled={marcar.isPending} onChange={(e) => marcar.mutate({ agresiva: e.target.checked })}>
        Agresiva
      </Casilla>
      <Casilla checked={m.noAdmitir ?? false} disabled={marcar.isPending} onChange={(e) => marcar.mutate({ noAdmitir: e.target.checked })}>
        No admitir
      </Casilla>
      {marcar.isError && <Aviso tono="error">{mensajeDe(marcar.error)}</Aviso>}
    </Tarjeta>
  )
}

/** HU-10: servicios anteriores (de la más reciente a la más antigua) con sus observaciones. Solo personal. */
export function HistorialMascota({ mascotaId }: { mascotaId: number }) {
  const { data, error } = useQuery({ queryKey: ['historial', mascotaId], queryFn: () => api.historial(mascotaId) })
  return (
    <section aria-labelledby="titulo-historial" className="grid gap-3">
      <h2 id="titulo-historial" className="text-lg font-semibold">Historial y observaciones</h2>
      <Tarjeta><NuevaObservacion mascotaId={mascotaId} /></Tarjeta>
      {error ? <Aviso tono="error">{mensajeDe(error)}</Aviso> : !data ? <Cargando /> : <Contenido historial={data} />}
    </section>
  )
}

function Contenido({ historial: h }: { historial: Historial }) {
  const vacio = h.citas.length === 0 && h.observacionesGenerales.length === 0 && h.cambiosAlerta.length === 0
  if (vacio) return <p className="text-sm text-slate-600">Todavía no hay servicios ni observaciones.</p>
  return (
    <>
      {h.observacionesGenerales.length > 0 && (
        <Tarjeta className="grid gap-2">
          <h3 className="font-medium">Observaciones generales</h3>
          <Notas notas={h.observacionesGenerales} />
        </Tarjeta>
      )}
      {h.citas.length > 0 && (
        <ol aria-label="Servicios anteriores" className="grid gap-2">
          {h.citas.map((c) => (
            <li key={c.id}>
              <Tarjeta className="grid gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="flex-1 font-medium">{fechaHora(c.inicio)}</p>
                  <Chip tono={c.estado === 'ENTREGADA' ? 'exito' : 'neutro'}>{ESTADOS_CITA[c.estado]}</Chip>
                </div>
                <p className="text-sm text-slate-600">
                  {c.servicios.map((s) => s.nombre).join(' + ')} · {pesos(c.valorTotal)} · {c.sede.nombre}
                  {c.groomer && ` · la atendió ${c.groomer.nombre}`}
                </p>
                {c.indicaciones && <p className="text-sm whitespace-pre-line">Indicaciones: {c.indicaciones}</p>}
                {c.motivoCancelacion && <p className="text-sm">Motivo de cancelación: {c.motivoCancelacion}</p>}
                <Notas notas={c.observaciones} />
              </Tarjeta>
            </li>
          ))}
        </ol>
      )}
      {h.cambiosAlerta.length > 0 && (
        <Tarjeta className="grid gap-2">
          <h3 className="font-medium">Cambios de alertas</h3>
          <ul className="grid gap-1 text-sm">
            {h.cambiosAlerta.map((a, i) => (
              <li key={i}>
                {a.activa ? 'Marcó' : 'Quitó'} «{a.etiqueta}» · {a.autor} · {fechaHora(a.fecha)}
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </>
  )
}

function Notas({ notas }: { notas: Observacion[] }) {
  if (notas.length === 0) return null
  return (
    <ul aria-label="Observaciones" className="grid gap-2">
      {notas.map((o) => (
        <li key={o.id} className="rounded-xl bg-slate-50 p-3 text-sm">
          <p className="whitespace-pre-line">{o.texto}</p>
          <p className="mt-1 text-xs text-slate-600">{o.autor} · {fechaHora(o.fecha)}</p>
        </li>
      ))}
    </ul>
  )
}
