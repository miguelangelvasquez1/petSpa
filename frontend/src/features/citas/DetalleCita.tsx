import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarClock, CalendarDays, CalendarX, ClipboardList, Hash, Hourglass, MapPin, Pencil, Save, Scissors, StickyNote, X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Cita } from '../../api/tipos'
import {
  Aviso, Boton, BotonEnlace, CampoLargo, Cargando, Dato, Encabezado, EstadoCita, FalloCarga, Tarjeta, TituloSeccion,
} from '../../components/ui'
import { diaDe, horaDe, pesos } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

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
        {!!c.retrasoMin && c.estado === 'CONFIRMADA' && (
          <Aviso tono="alerta">
            Vamos con un retraso de unos {c.retrasoMin} minutos: la cita podría empezar hacia las{' '}
            {horaDe(new Date(new Date(c.inicio).getTime() + c.retrasoMin * 60_000).toISOString())}. Gracias por tu paciencia.
          </Aviso>
        )}
        {!cliente && (
          <BotonEnlace variante="secundario" icono={ClipboardList} className="justify-self-start" to={`/agenda/citas/${c.id}`}>
            Abrir ficha de recepción
          </BotonEnlace>
        )}
        <Tarjeta relleno={false} className="grid gap-0 overflow-hidden">
          <div className="grid grid-cols-[1.5rem_1fr] items-center gap-x-3 gap-y-2 border-b border-borde px-4 py-4 sm:flex">
            <CalendarDays aria-hidden="true" className="size-6 shrink-0 text-primario-700" />
            <p className="min-w-0 flex-1 font-titulo text-lg font-bold text-tinta first-letter:uppercase sm:text-xl">
              {diaDe(c.inicio)} · <span className="tabular-nums">{horaDe(c.inicio)}</span>
            </p>
            <span className="col-start-2 justify-self-start"><EstadoCita estado={c.estado} /></span>
          </div>
          <dl className="divide-y divide-borde px-4">
            <Dato icono={MapPin} titulo="Sede">{c.sede.nombre} · {c.sede.direccion}</Dato>
            <Dato icono={Scissors} titulo="Servicios">
              <ul className="grid gap-2">
                {c.servicios.map((s) => (
                  <li key={s.id}>
                    <span className="font-semibold">{s.nombre}</span>
                    {s.descripcion && <p className="whitespace-pre-line text-sm text-tinta-suave">{s.descripcion}</p>}
                  </li>
                ))}
              </ul>
            </Dato>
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
      <TituloSeccion icono={StickyNote}>Indicaciones</TituloSeccion>
      {editando ? (
        <>
          <CampoLargo etiqueta="¿Hay algún detalle extra que debamos tener en cuenta? (opcional)" maxLength={1000} rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} />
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
  // Si el negocio avisó un retraso, no rige el plazo y la cita se puede cambiar hasta que pase ese retraso.
  const retraso = cita.retrasoMin ?? 0
  if (cita.estado !== 'CONFIRMADA' || new Date(cita.inicio).getTime() + retraso * 60_000 <= ahora) return null
  const horas = condiciones.data?.anticipacionCancelarH
  const fueraDePlazo = !retraso && horas != null && new Date(cita.inicio).getTime() - horas * 3_600_000 < ahora
  return (
    <Tarjeta className="grid gap-3">
      <TituloSeccion icono={CalendarClock}>¿Necesitas cambiarla?</TituloSeccion>
      {!retraso && (fueraDePlazo || horas === null) ? (
        <Aviso tono={fueraDePlazo ? 'alerta' : 'info'}>
          {fueraDePlazo ? `Faltan menos de ${horas} horas para la cita. ` : ''}Escríbenos por WhatsApp para cambiarla o cancelarla.
          {' '}<Link className="font-semibold underline underline-offset-2" to="/ayuda">Ver datos de contacto</Link>
        </Aviso>
      ) : (
        <>
          {retraso ? <Aviso tono="info">Si no puedes esperar, reprográmala o cancélala sin importar el plazo.</Aviso>
            : horas != null && <Aviso tono="info">Puedes reprogramarla o cancelarla hasta {horas} horas antes.</Aviso>}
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
