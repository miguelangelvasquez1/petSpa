import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Cita } from '../../api/tipos'
import { Aviso, Boton, CampoLargo, Cargando, Chip, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { ESTADOS_CITA, diaDe, horaDe, pesos } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

export function DetalleCita() {
  const id = Number(useParams().id)
  const nueva = useSearchParams()[0].has('nueva')
  const cliente = useSesion()!.usuario.rol === 'CLIENTE'
  const { data, error, refetch } = useQuery({ queryKey: ['citas', id], queryFn: () => api.cita(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  const c = data
  return (
    <>
      <Encabezado titulo={`Cita de ${c.mascota.nombre}`} volver={cliente ? '/citas' : undefined} />
      <div className="grid gap-4">
        {nueva && <Aviso tono="exito">¡Listo! Tu cita quedó confirmada.</Aviso>}
        <Tarjeta className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="flex-1 text-lg font-semibold">{diaDe(c.inicio)} · {horaDe(c.inicio)}</p>
            <Chip tono={c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO' ? 'neutro' : 'exito'}>{ESTADOS_CITA[c.estado]}</Chip>
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-slate-600">Sede</dt><dd>{c.sede.nombre} · {c.sede.direccion}</dd>
            <dt className="text-slate-600">Servicios</dt><dd>{c.servicios.map((s) => s.nombre).join(' + ')}</dd>
            <dt className="text-slate-600">Recogida aprox.</dt><dd>{horaDe(c.horaEstimadaRecogida)}</dd>
            <dt className="text-slate-600">Total</dt><dd className="font-semibold">{pesos(c.valorTotal)}</dd>
            <dt className="text-slate-600">Código</dt><dd className="font-mono tracking-wider">{c.codigo}</dd>
          </dl>
        </Tarjeta>
        <Indicaciones cita={c} />
      </div>
    </>
  )
}

/** HU-16: se ven siempre; se editan mientras la cita esté confirmada y no haya empezado. */
function Indicaciones({ cita }: { cita: Cita }) {
  const consultas = useQueryClient()
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(cita.indicaciones ?? '')
  const [ahora] = useState(() => Date.now())
  const editable = cita.estado === 'CONFIRMADA' && new Date(cita.inicio).getTime() > ahora
  const guardar = useMutation({
    mutationFn: () => api.cambiarIndicaciones(cita.id, texto.trim() || null),
    onSuccess: (actualizada) => {
      consultas.setQueryData(['citas', cita.id], actualizada)
      void consultas.invalidateQueries({ queryKey: ['citas'], exact: true })
      setEditando(false)
    },
  })
  return (
    <Tarjeta className="grid gap-3">
      <h2 className="font-semibold">Indicaciones</h2>
      {editando ? (
        <>
          <CampoLargo etiqueta="¿Qué quieres que le hagamos?" maxLength={1000} rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} />
          {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
          <div className="flex flex-wrap gap-2">
            <Boton disabled={guardar.isPending} onClick={() => guardar.mutate()}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
            <Boton variante="secundario" onClick={() => { setTexto(cita.indicaciones ?? ''); setEditando(false) }}>Cancelar</Boton>
          </div>
        </>
      ) : (
        <>
          <p className={`whitespace-pre-line ${cita.indicaciones ? '' : 'text-slate-600'}`}>{cita.indicaciones ?? 'Sin indicaciones'}</p>
          {editable && <Boton variante="secundario" className="justify-self-start" onClick={() => setEditando(true)}>Editar indicaciones</Boton>}
        </>
      )}
    </Tarjeta>
  )
}
