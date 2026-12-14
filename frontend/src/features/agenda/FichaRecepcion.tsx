import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { CitaPersonal, EstadoCita, Notificacion } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, CampoLargo, Cargando, Chip, Encabezado, FalloCarga, Seleccion, Tarjeta } from '../../components/ui'
import { ESTADOS_CITA, diaDe, edad, fecha, horaDe, hoy, pesos, telefonoLegible, textoTamano } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'
import { AlertaCarnet } from '../mascotas/carnet'
import { ImagenMascota } from '../mascotas/ImagenMascota'
import { NuevaObservacion } from '../mascotas/NuevaObservacion'
import { Alertas } from './AgendaDia'
import { AvisarAgendados } from './AvisarAgendados'

/** HU-17: ficha de recepción en un paso. HU-8: cambios de estado. HU-12: avisos fallidos para enviarlos a mano. */
export function FichaRecepcion() {
  const id = Number(useParams().id)
  const { data, error, refetch } = useQuery({ queryKey: ['agenda', 'ficha', id], queryFn: () => api.ficha(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  return data ? <Ficha cita={data} /> : <Cargando />
}

const ATENDIDA: EstadoCita[] = ['EN_ATENCION', 'LISTA_PARA_RECOGER', 'ENTREGADA']
const EN_CURSO: EstadoCita[] = ['CONFIRMADA', 'RECIBIDA', 'EN_ATENCION', 'LISTA_PARA_RECOGER']

const SIGUIENTE: Partial<Record<EstadoCita, { estado: EstadoCita; texto: string }>> = {
  CONFIRMADA: { estado: 'RECIBIDA', texto: 'Confirmar recepción' },
  RECIBIDA: { estado: 'EN_ATENCION', texto: 'Iniciar atención' },
  EN_ATENCION: { estado: 'LISTA_PARA_RECOGER', texto: 'Lista para recoger' },
  LISTA_PARA_RECOGER: { estado: 'ENTREGADA', texto: 'Entregada al propietario' },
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
    mutationFn: (estado: EstadoCita) =>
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

  return (
    <>
      <Encabezado titulo={`${m.nombre} · ${horaDe(c.inicio)}`} volver={`/agenda?fecha=${c.inicio.slice(0, 10)}`}>
        <Chip tono={c.estado === 'LISTA_PARA_RECOGER' ? 'exito' : 'neutro'}>{ESTADOS_CITA[c.estado]}</Chip>
      </Encabezado>
      <div className="grid gap-4">
        {c.llegadaTarde && c.estado === 'CONFIRMADA' && (
          <Aviso tono="alerta">Llegó después de la tolerancia de llegada. Puedes recibirla de todos modos o reprogramar la cita.</Aviso>
        )}
        {m.noAdmitir && <Aviso tono="error">Esta mascota está marcada como «no admitir».</Aviso>}
        <AlertaCarnet vacunacionVence={m.vacunacionVence} desparasitacionVence={m.desparasitacionVence} alDia={c.inicio.slice(0, 10)} />

        <Tarjeta className="grid gap-4 sm:grid-cols-[8rem_1fr]">
          {m.tieneFoto
            ? <ImagenMascota id={m.id} tipo="foto" alt={`Foto de ${m.nombre}`} className="size-32 rounded-2xl object-cover" />
            : <div aria-hidden="true" className="flex size-32 items-center justify-center rounded-2xl bg-slate-100 text-5xl">🐶</div>}
          <div className="grid gap-2">
            <Alertas cita={c} />
            <dl className="grid gap-1 text-sm sm:grid-cols-[9rem_1fr]">
              <dt className="text-slate-600">Raza y tamaño</dt><dd>{m.raza} · {textoTamano(m.tamano)}</dd>
              <dt className="text-slate-600">Edad</dt><dd>{m.fechaNacimiento ? edad(m.fechaNacimiento) : 'Sin dato'}</dd>
              <dt className="text-slate-600">Vacuna</dt>
              <dd className={m.vacunacionVencida ? 'font-semibold text-red-700' : ''}>
                {m.vacunacionVence ? `${m.vacunacionVencida ? 'Venció' : 'Vence'} el ${fecha(m.vacunacionVence)}` : 'Sin dato'}
              </dd>
              <dt className="text-slate-600">Desparasitación</dt>
              <dd className={m.desparasitacionVencida ? 'font-semibold text-red-700' : ''}>
                {m.desparasitacionVence ? `${m.desparasitacionVencida ? 'Venció' : 'Vence'} el ${fecha(m.desparasitacionVence)}` : 'Sin dato'}
              </dd>
              <dt className="text-slate-600">Notas del dueño</dt><dd className="whitespace-pre-line">{m.notas ?? 'Sin notas'}</dd>
            </dl>
          </div>
        </Tarjeta>

        <Tarjeta className="grid gap-2">
          <h2 className="font-semibold">Servicio</h2>
          <dl className="grid gap-1 text-sm sm:grid-cols-[9rem_1fr]">
            <dt className="text-slate-600">Fecha</dt><dd>{diaDe(c.inicio)} · {horaDe(c.inicio)} · {c.sede.nombre}</dd>
            <dt className="text-slate-600">Servicios</dt><dd>{c.servicios.map((s) => s.nombre).join(' + ')}</dd>
            <dt className="text-slate-600">Indicaciones</dt><dd className="whitespace-pre-line">{c.indicaciones ?? 'Sin indicaciones'}</dd>
            <dt className="text-slate-600">Valor</dt><dd className="font-semibold">{pesos(c.valorTotal)}</dd>
            <dt className="text-slate-600">Código</dt><dd className="font-mono tracking-wider">{c.codigo}</dd>
            <dt className="text-slate-600">Propietario</dt><dd>{c.cliente.nombre} · {telefonoLegible(c.cliente.telefono)}</dd>
            <dt className="text-slate-600">Recogida aprox.</dt><dd>{horaDe(c.horaEstimadaRecogida)}</dd>
            {c.groomer && <><dt className="text-slate-600">La atiende</dt><dd>{c.groomer.nombre}</dd></>}
            {c.horaLlegada && <><dt className="text-slate-600">Llegó</dt><dd>{horaDe(c.horaLlegada)}</dd></>}
            {c.horaLista && <><dt className="text-slate-600">Lista</dt><dd>{horaDe(c.horaLista)}</dd></>}
            {c.horaEntrega && <><dt className="text-slate-600">Entregada</dt><dd>{horaDe(c.horaEntrega)}</dd></>}
            {c.motivoCancelacion && <><dt className="text-slate-600">Motivo</dt><dd>{c.motivoCancelacion}</dd></>}
          </dl>
        </Tarjeta>

        {(siguiente || c.estado === 'CONFIRMADA') && (
          <Tarjeta className="grid gap-3">
            <h2 className="font-semibold">Acciones</h2>
            {siguiente?.estado === 'EN_ATENCION' && esAdmin && (
              <Seleccion etiqueta="¿Quién la atiende?" value={quienAtiende} onChange={(e) => setQuienAtiende(e.target.value)}>
                <option value="">Yo</option>
                {trabajadores.data?.filter((t) => t.activo).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </Seleccion>
            )}
            {(cambiar.isError || cancelar.isError) && <Aviso tono="error">{mensajeDe(cambiar.error ?? cancelar.error)}</Aviso>}
            <div className="flex flex-wrap gap-2">
              {siguiente && (
                <Boton disabled={cambiar.isPending} onClick={() => cambiar.mutate(siguiente.estado)}>{siguiente.texto}</Boton>
              )}
              {c.estado === 'CONFIRMADA' && (
                <>
                  <BotonEnlace variante="secundario" to={`/citas/${c.id}/reprogramar`}>Reprogramar</BotonEnlace>
                  {yaEmpezo && (
                    <Boton variante="secundario" disabled={cambiar.isPending} onClick={() => cambiar.mutate('NO_ASISTIO')}>No asistió</Boton>
                  )}
                  <Boton variante="peligro" onClick={() => setCancelando(true)}>Cancelar cita</Boton>
                </>
              )}
            </div>
            {cancelando && (
              <div className="grid gap-2">
                <CampoLargo etiqueta="Motivo (opcional)" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Boton variante="peligro" disabled={cancelar.isPending} onClick={() => cancelar.mutate()}>Sí, cancelar la cita</Boton>
                  <Boton variante="secundario" onClick={() => setCancelando(false)}>No</Boton>
                </div>
              </div>
            )}
          </Tarjeta>
        )}
        {ATENDIDA.includes(c.estado) && (
          <Tarjeta className="grid gap-2">
            <h2 className="font-semibold">Observaciones del servicio</h2>
            <NuevaObservacion mascotaId={m.id} citaId={c.id} />
            <BotonEnlace variante="secundario" className="justify-self-start" to={`/mascotas/${m.id}`}>Ver historial de {m.nombre}</BotonEnlace>
          </Tarjeta>
        )}
        {deHoyEnAdelante && (c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO') && <AvisarAgendados cita={c} tipo="ADELANTAR_CITA" />}
        {deHoyEnAdelante && EN_CURSO.includes(c.estado) && (avisandoRetraso
          ? <AvisarAgendados cita={c} tipo="RETRASO" />
          : <Boton variante="secundario" className="justify-self-start" onClick={() => setAvisandoRetraso(true)}>Avisar retraso a los siguientes</Boton>)}
        <Avisos citaId={c.id} />
      </div>
    </>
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
    <Tarjeta className="grid gap-2">
      <h2 className="font-semibold">Avisos al cliente</h2>
      {(reintentar.isError || manual.isError) && <Aviso tono="error">{mensajeDe(reintentar.error ?? manual.error)}</Aviso>}
      <ul className="grid gap-2">
        {data.map((n) => (
          <li key={n.id} className="grid gap-1 rounded-xl border border-slate-200 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex-1 font-medium">{TIPOS_AVISO[n.tipo]} · {n.canal === 'EMAIL' ? 'Correo' : 'WhatsApp'}</span>
              <Chip tono={n.estado === 'FALLIDA' ? 'error' : n.estado === 'CANCELADA' ? 'neutro' : 'exito'}>{ESTADOS_AVISO[n.estado]}</Chip>
            </div>
            {n.estado === 'PROGRAMADA' && <p className="text-slate-600">Sale el {diaDe(n.programadaPara)} a las {horaDe(n.programadaPara)}</p>}
            {n.error && <p className="text-red-700">{n.error}</p>}
            {n.estado === 'FALLIDA' && n.canal !== 'EMAIL' && (
              <div className="flex flex-wrap gap-2">
                {manual.data && manual.variables === n.id
                  ? <a href={manual.data.enlace} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-primario px-4 font-semibold text-white">Abrir WhatsApp</a>
                  : <Boton variante="secundario" disabled={manual.isPending} onClick={() => manual.mutate(n.id)}>Enviar por WhatsApp</Boton>}
                <Boton variante="secundario" disabled={reintentar.isPending} onClick={() => reintentar.mutate(n.id)}>Reintentar</Boton>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}
