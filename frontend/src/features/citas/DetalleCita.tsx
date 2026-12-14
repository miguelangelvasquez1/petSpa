import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react'
import {
  CalendarClock, CalendarDays, CalendarX, ClipboardList, Hash, Hourglass, MapPin, Pencil, Save, Scissors, StickyNote, X,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Cita } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, CampoLargo, Cargando, Encabezado, EstadoCita, FalloCarga, Tarjeta } from '../../components/ui'
import { diaDe, horaDe, pesos } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

// Título de cada tarjeta del detalle (V-24), con el mismo peso que las leyendas del asistente de agendar.
const TITULO = 'flex items-center gap-2 font-titulo text-lg font-bold text-tinta'
const ICONO_TITULO = 'size-5 shrink-0 text-primario-700'

export function DetalleCita() {
  const id = Number(useParams().id)
  const [parametros] = useSearchParams()
  const nueva = parametros.has('nueva')
  const reprogramada = parametros.has('reprogramada')
  const cliente = useSesion()!.usuario.rol === 'CLIENTE'
  const { data, error, refetch } = useQuery({ queryKey: ['citas', id], queryFn: () => api.cita(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  const c = data
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Encabezado titulo={`Cita de ${c.mascota.nombre}`} volver={cliente ? '/citas' : undefined} />
      <div className="grid gap-4">
        {nueva && <Aviso tono="exito">¡Listo! Tu cita quedó confirmada.</Aviso>}
        {reprogramada && <Aviso tono="exito">Tu cita quedó reprogramada. Te enviaremos la nueva confirmación por WhatsApp.</Aviso>}
        {!cliente && (
          <BotonEnlace variante="secundario" icono={ClipboardList} className="justify-self-start" to={`/agenda/citas/${c.id}`}>
            Abrir ficha de recepción
          </BotonEnlace>
        )}
        <Tarjeta className="grid gap-0 overflow-hidden p-0!">
          <div className="grid grid-cols-[1.5rem_1fr] items-center gap-x-3 gap-y-2 border-b border-borde px-4 py-4 sm:flex">
            <CalendarDays aria-hidden="true" className="size-6 shrink-0 text-primario-700" />
            <p className="min-w-0 flex-1 font-titulo text-lg font-bold text-tinta first-letter:uppercase sm:text-xl">
              {diaDe(c.inicio)} · <span className="tabular-nums">{horaDe(c.inicio)}</span>
            </p>
            <span className="col-start-2 justify-self-start"><EstadoCita estado={c.estado} /></span>
          </div>
          <dl className="divide-y divide-borde px-4">
            <Dato icono={MapPin} titulo="Sede">{c.sede.nombre} · {c.sede.direccion}</Dato>
            <Dato icono={Scissors} titulo="Servicios">{c.servicios.map((s) => s.nombre).join(' + ')}</Dato>
            <Dato icono={Hourglass} titulo="Recogida aprox."><span className="tabular-nums">{horaDe(c.horaEstimadaRecogida)}</span></Dato>
            <Dato icono={Hash} titulo="Código"><span className="font-mono tracking-wider">{c.codigo}</span></Dato>
          </dl>
          <dl className="flex items-baseline justify-between gap-3 border-t border-primario-200 bg-primario-50 px-4 py-4">
            <dt className="font-semibold text-primario-800">Total</dt>
            <dd className="font-titulo text-2xl font-extrabold text-primario-800 tabular-nums">{pesos(c.valorTotal)}</dd>
          </dl>
        </Tarjeta>
        <Indicaciones cita={c} />
        {cliente && <CambiarCita cita={c} />}
      </div>
    </div>
  )
}

/** Fila del resumen: ícono, dato y valor (mismo patrón que la confirmación de Agendar). */
function Dato({ icono: Icono, titulo, children }: { icono: LucideIcon; titulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[1.25rem_1fr] gap-x-3 gap-y-0.5 py-3 sm:grid-cols-[1.25rem_10rem_1fr]">
      <Icono aria-hidden="true" className="mt-0.5 size-5 text-primario-700" />
      <dt className="text-sm text-tinta-suave">{titulo}</dt>
      <dd className="col-start-2 min-w-0 break-words text-tinta sm:col-start-3">{children}</dd>
    </div>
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
      <h2 className={TITULO}><StickyNote aria-hidden="true" className={ICONO_TITULO} />Indicaciones</h2>
      {editando ? (
        <>
          <CampoLargo etiqueta="¿Qué quieres que le hagamos?" maxLength={1000} rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} />
          {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
          <div className="flex flex-wrap gap-2">
            <Boton icono={Save} cargando={guardar.isPending} onClick={() => guardar.mutate()}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
            <Boton variante="secundario" icono={X} onClick={() => { setTexto(cita.indicaciones ?? ''); setEditando(false) }}>Cancelar</Boton>
          </div>
        </>
      ) : (
        <>
          <p className={`whitespace-pre-line ${cita.indicaciones ? 'text-tinta' : 'text-tinta-suave italic'}`}>{cita.indicaciones ?? 'Sin indicaciones'}</p>
          {editable && (
            <Boton variante="secundario" icono={Pencil} className="justify-self-start" onClick={() => setEditando(true)}>Editar indicaciones</Boton>
          )}
        </>
      )}
    </Tarjeta>
  )
}

/**
 * HU-7: el cliente reprograma o cancela con la anticipación que define el negocio. Fuera de plazo, o si el negocio
 * aún no la define, debe escribir por WhatsApp (la API lo confirma con 422).
 */
function CambiarCita({ cita }: { cita: Cita }) {
  const consultas = useQueryClient()
  const navegar = useNavigate()
  const [confirmando, setConfirmando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [ahora] = useState(() => Date.now())
  const condiciones = useQuery({ queryKey: ['condiciones'], queryFn: api.condiciones })
  const cancelar = useMutation({
    mutationFn: () => api.cancelar(cita.id, motivo.trim() || null),
    onSuccess: (actualizada) => {
      consultas.setQueryData(['citas', cita.id], actualizada)
      void consultas.invalidateQueries({ queryKey: ['citas'], exact: true })
      setConfirmando(false)
    },
  })
  if (cita.estado !== 'CONFIRMADA' || new Date(cita.inicio).getTime() <= ahora) return null
  const horas = condiciones.data?.anticipacionCancelarH
  const fueraDePlazo = horas != null && new Date(cita.inicio).getTime() - horas * 3_600_000 < ahora
  return (
    <Tarjeta className="grid gap-3">
      <h2 className={TITULO}><CalendarClock aria-hidden="true" className={ICONO_TITULO} />¿Necesitas cambiarla?</h2>
      {fueraDePlazo || horas === null ? (
        <Aviso tono={fueraDePlazo ? 'alerta' : 'info'}>
          {fueraDePlazo ? `Faltan menos de ${horas} horas para la cita. ` : ''}Escríbenos por WhatsApp para cambiarla o cancelarla.
        </Aviso>
      ) : (
        <>
          {horas != null && <Aviso tono="info">Puedes reprogramarla o cancelarla hasta {horas} horas antes.</Aviso>}
          {cancelar.isError && <Aviso tono="error">{mensajeDe(cancelar.error)}</Aviso>}
          {confirmando ? (
            <div className="grid gap-3 rounded-control border border-error-200 bg-error-50 p-3">
              <CampoLargo etiqueta="¿Por qué la cancelas? (opcional)" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Boton variante="peligro" icono={CalendarX} cargando={cancelar.isPending} onClick={() => cancelar.mutate()}>Sí, cancelar la cita</Boton>
                <Boton variante="secundario" onClick={() => setConfirmando(false)}>No</Boton>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Boton variante="secundario" icono={CalendarClock} onClick={() => navegar(`/citas/${cita.id}/reprogramar`)}>Reprogramar</Boton>
              <Boton variante="peligro" icono={CalendarX} onClick={() => setConfirmando(true)}>Cancelar cita</Boton>
            </div>
          )}
        </>
      )}
    </Tarjeta>
  )
}
