import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react'
import {
  BellRing, Cake, CalendarClock, CalendarDays, CircleCheckBig, CircleX, ClipboardCheck, Clock, ExternalLink, Hash, History,
  LogIn, Mail, MessageCircle, MessageSquareText, NotebookPen, Phone, Pill, RotateCw, Ruler, Scissors, ShieldAlert, Syringe,
  Timer, UserRound, UserX,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { CitaPersonal, EstadoCita as Estado, Notificacion } from '../../api/tipos'
import {
  Aviso, Boton, BotonEnlace, CampoLargo, Cargando, Chip, Encabezado, EstadoCita, FalloCarga, Seleccion, Tarjeta,
} from '../../components/ui'
import { diaDe, edad, fecha, horaDe, hoy, pesos, telefonoLegible, textoTamano } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'
import { AlertaCarnet } from '../mascotas/carnet'
import { NuevaObservacion } from '../mascotas/NuevaObservacion'
import { Avatar } from '../mascotas/resumen'
import { Alertas } from './AgendaDia'
import { AvisarAgendados } from './AvisarAgendados'

/** HU-17: ficha de recepción en un paso. HU-8: cambios de estado. HU-12: avisos fallidos para enviarlos a mano. */
export function FichaRecepcion() {
  const id = Number(useParams().id)
  const { data, error, refetch } = useQuery({ queryKey: ['agenda', 'ficha', id], queryFn: () => api.ficha(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  return data ? <Ficha cita={data} /> : <Cargando />
}

const ATENDIDA: Estado[] = ['EN_ATENCION', 'LISTA_PARA_RECOGER', 'ENTREGADA']
const EN_CURSO: Estado[] = ['CONFIRMADA', 'RECIBIDA', 'EN_ATENCION', 'LISTA_PARA_RECOGER']

const SIGUIENTE: Partial<Record<Estado, { estado: Estado; texto: string; icono: LucideIcon }>> = {
  CONFIRMADA: { estado: 'RECIBIDA', texto: 'Confirmar recepción', icono: ClipboardCheck },
  RECIBIDA: { estado: 'EN_ATENCION', texto: 'Iniciar atención', icono: Scissors },
  EN_ATENCION: { estado: 'LISTA_PARA_RECOGER', texto: 'Lista para recoger', icono: BellRing },
  LISTA_PARA_RECOGER: { estado: 'ENTREGADA', texto: 'Entregada al propietario', icono: CircleCheckBig },
}

/** Ícono en un cuadro suave, igual que los datos de la ficha de la mascota (V-22). */
function IconoDato({ icono: Icono, tono = 'bg-primario-50 text-primario-700' }: { icono: LucideIcon; tono?: string }) {
  return (
    <span className={`flex size-9 shrink-0 items-center justify-center rounded-control ${tono}`}>
      <Icono aria-hidden="true" className="size-5" />
    </span>
  )
}

/** Par dt/dd con ícono. Va dentro de un `dl` (el `div` que los agrupa es válido en HTML). */
function Dato({ icono, nombre, className = '', claseValor = '', children }:
  { icono: LucideIcon; nombre: string; className?: string; claseValor?: string; children: ReactNode }) {
  return (
    <div className={`flex gap-3 ${className}`}>
      <IconoDato icono={icono} />
      <div className="min-w-0">
        <dt className="text-sm text-tinta-suave">{nombre}</dt>
        <dd className={`break-words ${claseValor || 'font-medium'}`}>{children}</dd>
      </div>
    </div>
  )
}

function Ficha({ cita: c }: { cita: CitaPersonal }) {
  const m = c.mascota
  const consultas = useQueryClient()
  const esAdmin = useSesion()!.usuario.rol === 'ADMIN'
  const [quienAtiende, setQuienAtiende] = useState('')
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const trabajadores = useQuery({ queryKey: ['trabajadores'], queryFn: api.trabajadores, enabled: esAdmin && c.estado === 'RECIBIDA' })
  const actualizar = async (nueva: CitaPersonal) => {
    consultas.setQueryData(['agenda', 'ficha', c.id], nueva)
    await consultas.invalidateQueries({ queryKey: ['agenda'], refetchType: 'none' })
    await consultas.invalidateQueries({ queryKey: ['avisos', c.id] })
  }
  const cambiar = useMutation({
    mutationFn: (estado: Estado) =>
      api.cambiarEstado(c.id, estado, estado === 'EN_ATENCION' && quienAtiende ? Number(quienAtiende) : undefined),
    onSuccess: actualizar,
  })
  const cancelar = useMutation({
    mutationFn: () => api.cancelar(c.id, motivo.trim() || null),
    onSuccess: async () => {
      setCancelando(false)
      await actualizar(await api.ficha(c.id))
    },
  })
  const siguiente = SIGUIENTE[c.estado]
  const [ahora] = useState(() => Date.now())
  const yaEmpezo = new Date(c.inicio).getTime() <= ahora
  const deHoyEnAdelante = c.inicio.slice(0, 10) >= hoy()
  const [avisandoRetraso, setAvisandoRetraso] = useState(false)
  const enviando = (estado: Estado) => cambiar.isPending && cambiar.variables === estado
  // Alertas internas o de la cita: con alguna activa, la franja de alertas se tiñe de error (como en la ficha de la mascota).
  const hayAlertas = m.noAdmitir || m.agresiva || c.cliente.propietarioComplicado || m.vacunacionVencida
    || m.desparasitacionVencida || Boolean(c.llegadaTarde) || c.avisosFallidos.length > 0
  const vence = (iso: string | null, vencida: boolean) => (iso ? `${vencida ? 'Venció' : 'Vence'} el ${fecha(iso)}` : 'Sin dato')

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <Encabezado titulo={`${m.nombre} · ${horaDe(c.inicio)}`} volver={`/agenda?fecha=${c.inicio.slice(0, 10)}`}>
        <EstadoCita estado={c.estado} />
      </Encabezado>
      {c.llegadaTarde && c.estado === 'CONFIRMADA' && (
        <Aviso tono="alerta">Llegó después de la tolerancia de llegada. Puedes recibirla de todos modos o reprogramar la cita.</Aviso>
      )}
      {m.noAdmitir && <Aviso tono="error">Esta mascota está marcada como «no admitir».</Aviso>}
      <AlertaCarnet vacunacionVence={m.vacunacionVence} desparasitacionVence={m.desparasitacionVence} alDia={c.inicio.slice(0, 10)} />

      {/* Cabecera de la mascota: foto, dueño, alertas y datos para recibirla. */}
      <Tarjeta className="grid overflow-hidden p-0!">
        <div className="flex flex-wrap items-center gap-4 bg-cielo-50 p-4 sm:flex-nowrap sm:p-5">
          {/* Avatar pide una Mascota completa; solo usa id, nombre y tieneFoto. */}
          <Avatar mascota={{ ...m, clienteId: c.cliente.id, tieneCarnet: false }} className="size-20 sm:size-24" />
          <dl className="grid min-w-0 flex-1 gap-1">
            <dt className="text-sm text-tinta-suave">Propietario</dt>
            <dd className="grid gap-0.5">
              <span className="flex items-center gap-2 font-titulo text-lg font-bold break-words">
                <UserRound aria-hidden="true" className="size-5 shrink-0 text-primario-700" />{c.cliente.nombre}
              </span>
              <span className="flex items-center gap-2 text-tinta-suave tabular-nums">
                <Phone aria-hidden="true" className="size-4 shrink-0" />
                <span><span className="sr-only">· </span>{telefonoLegible(c.cliente.telefono)}</span>
              </span>
            </dd>
          </dl>
        </div>
        {hayAlertas && (
          <div className="flex items-start gap-2 border-y border-error-200 bg-error-50 px-4 py-3 sm:px-5">
            <ShieldAlert aria-hidden="true" className="mt-1 size-5 shrink-0 text-error-700" />
            <Alertas cita={c} />
          </div>
        )}
        <dl className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <Dato icono={Ruler} nombre="Raza y tamaño">{m.raza} · {textoTamano(m.tamano)}</Dato>
          <Dato icono={Cake} nombre="Edad" claseValor={m.fechaNacimiento ? '' : 'text-tinta-suave'}>
            {m.fechaNacimiento ? edad(m.fechaNacimiento) : 'Sin dato'}
          </Dato>
          <Dato icono={Syringe} nombre="Vacuna"
            claseValor={m.vacunacionVencida ? 'font-semibold text-error-700' : m.vacunacionVence ? '' : 'text-tinta-suave'}>
            {vence(m.vacunacionVence, m.vacunacionVencida)}
          </Dato>
          <Dato icono={Pill} nombre="Desparasitación"
            claseValor={m.desparasitacionVencida ? 'font-semibold text-error-700' : m.desparasitacionVence ? '' : 'text-tinta-suave'}>
            {vence(m.desparasitacionVence, m.desparasitacionVencida)}
          </Dato>
          <Dato icono={NotebookPen} nombre="Notas del dueño" className="sm:col-span-2"
            claseValor={`whitespace-pre-line ${m.notas ? '' : 'text-tinta-suave'}`}>
            {m.notas ?? 'Sin notas'}
          </Dato>
        </dl>
      </Tarjeta>

      {/* Cita de hoy: servicio, total e indicaciones arriba; la acción de estado al pie. */}
      <Tarjeta className="grid overflow-hidden p-0!">
        <div className="grid gap-4 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Scissors aria-hidden="true" className="size-5 shrink-0 text-primario-700" />Servicio
          </h2>
          <div className="grid gap-4">
            <dl className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 rounded-control border border-primario-100 bg-primario-50 p-4">
              <div className="min-w-0">
                <dt className="text-sm text-tinta-suave">Servicios</dt>
                <dd className="font-titulo text-lg font-bold break-words">{c.servicios.map((s) => s.nombre).join(' + ')}</dd>
              </div>
              <div className="text-right">
                <dt className="text-sm text-tinta-suave">Valor</dt>
                <dd className="font-titulo text-2xl font-extrabold text-primario-700 tabular-nums">{pesos(c.valorTotal)}</dd>
              </div>
            </dl>
            <dl className={`rounded-control border-l-4 p-3 ${c.indicaciones ? 'border-tierra-400 bg-tierra-50' : 'border-borde bg-fondo'}`}>
              <dt className="flex items-center gap-1.5 text-sm font-semibold text-tierra-800">
                <MessageSquareText aria-hidden="true" className="size-4 shrink-0" />Indicaciones
              </dt>
              <dd className={`mt-1 break-words whitespace-pre-line ${c.indicaciones ? 'font-medium' : 'text-tinta-suave'}`}>
                {c.indicaciones ?? 'Sin indicaciones'}
              </dd>
            </dl>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Dato icono={CalendarDays} nombre="Fecha" className="sm:col-span-2">
                {diaDe(c.inicio)} · {horaDe(c.inicio)} · {c.sede.nombre}
              </Dato>
              <Dato icono={Hash} nombre="Código" claseValor="font-mono font-medium tracking-wider">{c.codigo}</Dato>
              <Dato icono={Clock} nombre="Recogida aprox.">{horaDe(c.horaEstimadaRecogida)}</Dato>
              {c.groomer && <Dato icono={UserRound} nombre="La atiende">{c.groomer.nombre}</Dato>}
              {c.horaLlegada && <Dato icono={LogIn} nombre="Llegó">{horaDe(c.horaLlegada)}</Dato>}
              {c.horaLista && <Dato icono={BellRing} nombre="Lista">{horaDe(c.horaLista)}</Dato>}
              {c.horaEntrega && <Dato icono={CircleCheckBig} nombre="Entregada">{horaDe(c.horaEntrega)}</Dato>}
              {c.motivoCancelacion && (
                <Dato icono={CircleX} nombre="Motivo" className="sm:col-span-2">{c.motivoCancelacion}</Dato>
              )}
            </dl>
          </div>
        </div>

        {(siguiente || c.estado === 'CONFIRMADA') && (
          <div className="grid gap-3 border-t border-borde bg-fondo p-4 sm:p-5">
            <h2 className="text-sm font-bold tracking-wide text-tinta-suave uppercase">Acciones</h2>
            {siguiente?.estado === 'EN_ATENCION' && esAdmin && (
              <div className="sm:max-w-xs">
                <Seleccion etiqueta="¿Quién la atiende?" value={quienAtiende} onChange={(e) => setQuienAtiende(e.target.value)}>
                  <option value="">Yo</option>
                  {trabajadores.data?.filter((t) => t.activo).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </Seleccion>
              </div>
            )}
            {(cambiar.isError || cancelar.isError) && <Aviso tono="error">{mensajeDe(cambiar.error ?? cancelar.error)}</Aviso>}
            <div className="flex flex-wrap gap-2">
              {siguiente && (
                <Boton icono={siguiente.icono} className="w-full sm:w-auto" disabled={cambiar.isPending}
                  cargando={enviando(siguiente.estado)} onClick={() => cambiar.mutate(siguiente.estado)}>
                  {siguiente.texto}
                </Boton>
              )}
              {c.estado === 'CONFIRMADA' && (
                <>
                  <BotonEnlace variante="secundario" icono={CalendarClock} to={`/citas/${c.id}/reprogramar`}>Reprogramar</BotonEnlace>
                  {yaEmpezo && (
                    <Boton variante="secundario" icono={UserX} disabled={cambiar.isPending} cargando={enviando('NO_ASISTIO')}
                      onClick={() => cambiar.mutate('NO_ASISTIO')}>No asistió</Boton>
                  )}
                  <Boton variante="peligro" icono={CircleX} onClick={() => setCancelando(true)}>Cancelar cita</Boton>
                </>
              )}
            </div>
            {cancelando && (
              <div className="grid gap-3 rounded-control border border-error-200 bg-error-50 p-4">
                <CampoLargo etiqueta="Motivo (opcional)" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Boton variante="peligro" icono={CircleX} cargando={cancelar.isPending} onClick={() => cancelar.mutate()}>
                    Sí, cancelar la cita
                  </Boton>
                  <Boton variante="secundario" onClick={() => setCancelando(false)}>No</Boton>
                </div>
              </div>
            )}
          </div>
        )}
      </Tarjeta>

      {ATENDIDA.includes(c.estado) && (
        <Tarjeta className="grid gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <MessageSquareText aria-hidden="true" className="size-5 shrink-0 text-primario-700" />Observaciones del servicio
          </h2>
          <NuevaObservacion mascotaId={m.id} citaId={c.id} />
          <BotonEnlace variante="fantasma" icono={History} className="justify-self-start" to={`/mascotas/${m.id}`}>
            Ver historial de {m.nombre}
          </BotonEnlace>
        </Tarjeta>
      )}
      {deHoyEnAdelante && (c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO') && <AvisarAgendados cita={c} tipo="ADELANTAR_CITA" />}
      {deHoyEnAdelante && EN_CURSO.includes(c.estado) && (avisandoRetraso
        ? <AvisarAgendados cita={c} tipo="RETRASO" />
        : (
          <Boton variante="secundario" icono={Timer} className="justify-self-start" onClick={() => setAvisandoRetraso(true)}>
            Avisar retraso a los siguientes
          </Boton>
        ))}
      <Avisos citaId={c.id} />
    </div>
  )
}

const TIPOS_AVISO: Record<string, string> = {
  CONFIRMACION: 'Confirmación', RECORDATORIO: 'Recordatorio', MASCOTA_LISTA: 'Mascota lista', SEGUNDO_AVISO: 'Segundo aviso',
  ADELANTAR_CITA: 'Adelantar cita', RETRASO: 'Retraso',
}
const ESTADOS_AVISO: Record<Notificacion['estado'], string> = {
  PROGRAMADA: 'Programado', ENVIADA: 'Enviado', ENTREGADA: 'Entregado', LEIDA: 'Leído', FALLIDA: 'No se envió', CANCELADA: 'Cancelado',
}

/** HU-9 y HU-12: qué avisos salieron y, si uno falló, reintentarlo o enviarlo a mano por WhatsApp. */
function Avisos({ citaId }: { citaId: number }) {
  const consultas = useQueryClient()
  const { data, error } = useQuery({ queryKey: ['avisos', citaId], queryFn: () => api.avisosDeCita(citaId) })
  const reintentar = useMutation({
    mutationFn: api.reintentarAviso,
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['avisos', citaId] }),
  })
  // El enlace se muestra para que la persona lo abra: un window.open tras una petición lo bloquea el navegador.
  const manual = useMutation({ mutationFn: api.enlaceManual })
  if (error) return <Aviso tono="error">{mensajeDe(error)}</Aviso>
  if (!data || data.length === 0) return null
  return (
    <Tarjeta className="grid gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <BellRing aria-hidden="true" className="size-5 shrink-0 text-primario-700" />Avisos al cliente
      </h2>
      {(reintentar.isError || manual.isError) && <Aviso tono="error">{mensajeDe(reintentar.error ?? manual.error)}</Aviso>}
      <ul className="grid gap-2">
        {data.map((n) => {
          const fallida = n.estado === 'FALLIDA'
          const Canal = n.canal === 'EMAIL' ? Mail : MessageCircle
          return (
            <li key={n.id}
              className={`flex gap-3 rounded-control border p-3 text-sm ${fallida ? 'border-error-200 bg-error-50' : 'border-borde'}`}>
              <IconoDato icono={Canal} tono={fallida ? 'bg-error-100 text-error-700' : 'bg-cielo-100 text-cielo-700'} />
              <div className="grid min-w-0 flex-1 gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 font-semibold">{TIPOS_AVISO[n.tipo]} · {n.canal === 'EMAIL' ? 'Correo' : 'WhatsApp'}</span>
                  <Chip tono={fallida ? 'error' : n.estado === 'CANCELADA' ? 'neutro' : 'exito'}>{ESTADOS_AVISO[n.estado]}</Chip>
                </div>
                {n.estado === 'PROGRAMADA' && <p className="text-tinta-suave">Sale el {diaDe(n.programadaPara)} a las {horaDe(n.programadaPara)}</p>}
                {n.error && <p className="text-error-700">{n.error}</p>}
                {fallida && n.canal !== 'EMAIL' && (
                  <div className="mt-1 flex flex-wrap gap-2">
                    {manual.data && manual.variables === n.id
                      ? (
                        <a href={manual.data.enlace} target="_blank" rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center gap-2 rounded-control bg-primario-600 px-4 font-semibold text-white
                            shadow-suave transition-colors hover:bg-primario-700 focus-visible:outline-2 focus-visible:outline-offset-2
                            focus-visible:outline-primario-600">
                          <ExternalLink aria-hidden="true" className="size-5 shrink-0" />Abrir WhatsApp
                        </a>
                      )
                      : (
                        <Boton variante="secundario" icono={MessageCircle} disabled={manual.isPending}
                          cargando={manual.isPending && manual.variables === n.id} onClick={() => manual.mutate(n.id)}>
                          Enviar por WhatsApp
                        </Boton>
                      )}
                    <Boton variante="secundario" icono={RotateCw} disabled={reintentar.isPending}
                      cargando={reintentar.isPending && reintentar.variables === n.id} onClick={() => reintentar.mutate(n.id)}>
                      Reintentar
                    </Boton>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Tarjeta>
  )
}
