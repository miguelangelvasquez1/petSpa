import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import {
  Ban, CalendarX, ChevronRight, ClipboardList, Clock, MapPin, MessageSquareOff, MessageCircleWarning, Search,
  SearchX, Timer, TriangleAlert, UserRound,
} from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { CitaPersonal } from '../../api/tipos'
import {
  Aviso, Boton, Campo, Cargando, Encabezado, EstadoCita, EstadoVacio, FalloCarga, Seleccion, Tarjeta, TarjetaEnlace,
} from '../../components/ui'
import { diaCorto, horaDe, hoy, infoTemperamento, textoTamano } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'
import { FiltroPeriodo } from './FiltroPeriodo'
import { PendientesRecoger } from './PendientesRecoger'
import { VoyTarde } from './VoyTarde'

/**
 * HU-8: citas de un día o de un rango de fechas ordenadas por hora, con los datos y alertas de cada mascota. HU-17: búsqueda por código,
 * mascota, propietario o celular. HU-12: alerta si un aviso de WhatsApp no salió. HU-13: pendientes de recoger.
 * Diseño (V-25, W5): filtros en una barra, una tarjeta por cita con la hora en su columna y la tarjeta completa como
 * enlace a la ficha de recepción (la acción principal de cada cita). Ancho completo, según la convención de V-13.
 */
export function AgendaDia() {
  const [parametros, setParametros] = useSearchParams()
  const desde = parametros.get('fecha') ?? hoy()
  const fin = parametros.get('hasta')
  const hasta = fin && fin > desde ? fin : desde
  const unDia = desde === hasta
  const periodo = unDia ? diaCorto(desde) : `${diaCorto(desde)} al ${diaCorto(hasta)}`
  const sedeElegida = parametros.get('sede')
  const [busqueda, setBusqueda] = useState('')
  const termino = busqueda.trim()
  const admin = useSesion()!.usuario.rol === 'ADMIN'
  const [avisandoRetraso, setAvisandoRetraso] = useState(false)

  const sedes = useQuery({ queryKey: ['sedes', 'activas'], queryFn: () => api.sedes() })
  const agenda = useQuery({
    queryKey: ['agenda', desde, hasta, sedeElegida],
    queryFn: () => api.agenda(desde, sedeElegida ? Number(sedeElegida) : undefined, hasta),
    refetchInterval: 60_000,
  })
  const resultados = useQuery({
    queryKey: ['agenda', 'buscar', desde, hasta, termino],
    queryFn: () => api.buscarCitas(termino, desde, hasta),
    enabled: termino.length >= 2,
  })
  const cambiar = (clave: string, valor: string | null) => {
    const nuevos = new URLSearchParams(parametros)
    if (valor) nuevos.set(clave, valor)
    else nuevos.delete(clave)
    setParametros(nuevos, { replace: true })
  }
  const cambiarPeriodo = (nuevoDesde: string, nuevoHasta: string) => {
    const nuevos = new URLSearchParams(parametros)
    nuevos.set('fecha', nuevoDesde)
    if (nuevoHasta !== nuevoDesde) nuevos.set('hasta', nuevoHasta)
    else nuevos.delete('hasta')
    setParametros(nuevos, { replace: true })
  }
  // Sin sede elegida, la API usa la sede donde trabaja quien consulta (o todas): se refleja en el selector.
  const sedeMostrada = sedeElegida ?? (agenda.data?.sedeId ? String(agenda.data.sedeId) : '')

  return (
    <>
      <Encabezado titulo={unDia ? 'Agenda del día' : 'Agenda'}>
        {!avisandoRetraso && (
          <Boton variante="secundario" icono={Timer} onClick={() => setAvisandoRetraso(true)}>
            {admin ? 'Trabajador con retraso' : 'Voy tarde'}
          </Boton>
        )}
      </Encabezado>
      {avisandoRetraso && <VoyTarde admin={admin} cerrar={() => setAvisandoRetraso(false)} />}
      <Tarjeta className="mb-5 grid items-start gap-3 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,19rem)_minmax(0,13rem)_minmax(0,1fr)]">
        <FiltroPeriodo desde={desde} hasta={hasta} onCambio={cambiarPeriodo} />
        <Seleccion etiqueta="Sede" value={sedeMostrada} onChange={(e) => cambiar('sede', e.target.value || null)}>
          <option value="">Todas las sedes</option>
          {sedes.data?.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
        </Seleccion>
        <div className="lg:col-span-1">
          <Campo etiqueta="Buscar cita" type="search" icono={Search} value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            ayuda="Código de la cita, nombre de la mascota o del propietario, o celular." />
        </div>
      </Tarjeta>

      {termino.length >= 2 ? (
        <section aria-label="Resultados de la búsqueda" className="grid gap-3">
          <h2 className="font-titulo text-lg font-bold text-tinta">Resultados del {periodo}</h2>
          {resultados.error ? <Aviso tono="error">{mensajeDe(resultados.error)}</Aviso>
            : !resultados.data ? <Cargando />
              : resultados.data.length === 0 ? <EstadoVacio icono={SearchX} titulo={unDia ? 'No hay citas que coincidan ese día.' : 'No hay citas que coincidan en esas fechas.'} />
                : unDia ? resultados.data.map((c) => <FilaCita key={c.id} cita={c} />)
                  : <PorDia citas={resultados.data} />}
        </section>
      ) : agenda.error ? <FalloCarga mensaje={mensajeDe(agenda.error)} reintentar={agenda.refetch} />
        : !agenda.data ? <Cargando />
          : (
            <>
              <PendientesRecoger sedeId={agenda.data.sedeId ?? undefined} />
              <section aria-label={unDia ? 'Citas del día' : 'Citas del periodo'} className="grid gap-3">
                {agenda.data.citas.length === 0
                  ? <EstadoVacio icono={CalendarX} titulo={unDia ? 'No hay citas este día.' : 'No hay citas en estas fechas.'} />
                  : unDia ? agenda.data.citas.map((c) => <FilaCita key={c.id} cita={c} />)
                    : <PorDia citas={agenda.data.citas} />}
              </section>
            </>
          )}
    </>
  )
}

/** En un rango, las citas van agrupadas bajo el título de su día. */
function PorDia({ citas }: { citas: CitaPersonal[] }) {
  const dias = [...new Set(citas.map((c) => c.inicio.slice(0, 10)))]
  return dias.map((dia) => (
    <div key={dia} className="grid gap-3">
      <h2 className="mt-2 font-titulo text-lg font-bold text-tinta">{diaCorto(dia)}</h2>
      {citas.filter((c) => c.inicio.startsWith(dia)).map((c) => <FilaCita key={c.id} cita={c} />)}
    </div>
  ))
}

/*
 * Tarjeta de una cita. En el celular: hora y estado arriba, datos debajo a todo el ancho.
 * Desde sm: tres columnas (hora | datos | estado). Las áreas de la rejilla mantienen el orden del DOM
 * (hora, datos, estado), que es el orden en que la lee un lector de pantalla.
 */
function FilaCita({ cita: c }: { cita: CitaPersonal }) {
  const inactiva = c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO'
  return (
    <TarjetaEnlace to={`/agenda/citas/${c.id}`} tono={inactiva ? 'apagada' : 'normal'}
      className={`group grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 [grid-template-areas:'hora_estado'_'datos_datos']
        sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:[grid-template-areas:'hora_datos_estado']`}>
      <p className={`[grid-area:hora] self-center font-titulo text-lg font-extrabold whitespace-nowrap tabular-nums
        sm:self-stretch sm:border-r sm:border-borde sm:pt-0.5 sm:pr-3 sm:text-xl
        ${inactiva ? 'text-tinta-suave line-through' : 'text-secundario-900'}`}>
        {horaDe(c.inicio)}
      </p>
      <div className="grid min-w-0 gap-1.5 [grid-area:datos]">
        <p className="wrap-break-word text-tinta">
          <span className="font-titulo text-lg font-bold">{c.mascota.nombre}</span>
          <span className="text-tinta-suave"> · {c.mascota.raza} · {textoTamano(c.mascota.tamano)}</span>
          {c.mascota.temperamento && (
            <span className="ml-1.5" title={infoTemperamento(c.mascota.temperamento).texto}>
              <span aria-hidden="true">{infoTemperamento(c.mascota.temperamento).emoji}</span>
              <span className="sr-only">Temperamento: {infoTemperamento(c.mascota.temperamento).texto}</span>
            </span>
          )}
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-tinta-suave">
          <DatoLinea icono={UserRound}>{c.cliente.nombre}</DatoLinea>
          <DatoLinea icono={ClipboardList}>{c.servicios.map((s) => s.nombre).join(' + ')}</DatoLinea>
          <DatoLinea icono={MapPin}>{c.sede.nombre}</DatoLinea>
        </ul>
        <Alertas cita={c} />
      </div>
      <div className="flex items-center gap-1 self-start [grid-area:estado]">
        <EstadoCita estado={c.estado} />
        <ChevronRight aria-hidden="true"
          className="hidden size-5 shrink-0 text-tinta-suave transition-transform group-hover:translate-x-0.5 group-hover:text-primario-600 sm:block" />
      </div>
    </TarjetaEnlace>
  )
}

function DatoLinea({ icono: Icono, children }: { icono: LucideIcon; children: string }) {
  return (
    <li className="flex min-w-0 items-start gap-1.5">
      <Icono aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 wrap-break-word">{children}</span>
    </li>
  )
}

// Alertas fuertes (error) en rojo y las de seguimiento en naranja; cada una con su ícono para no depender del color.
const ESTILO_ALERTA = {
  error: 'border-error-300 bg-error-100 text-error-800',
  alerta: 'border-alerta-300 bg-alerta-100 text-alerta-800',
}

/** Alertas internas para el personal (Ley 1581: nunca se muestran al cliente). */
export function Alertas({ cita: c }: { cita: CitaPersonal }) {
  const alertas: [string, keyof typeof ESTILO_ALERTA, LucideIcon][] = []
  if (c.mascota.noAdmitir) alertas.push(['No admitir', 'error', Ban])
  if (c.mascota.agresiva) alertas.push(['Agresiva', 'error', TriangleAlert])
  if (c.cliente.propietarioComplicado) alertas.push(['Propietario complicado', 'alerta', MessageCircleWarning])
  if (c.llegadaTarde) alertas.push(['Llega tarde', 'alerta', Clock])
  if (c.retrasoMin && c.estado === 'CONFIRMADA') alertas.push([`Retraso avisado: ${c.retrasoMin} min`, 'alerta', Timer])
  if (c.avisosFallidos.length > 0) alertas.push(['WhatsApp sin enviar', 'error', MessageSquareOff])
  if (alertas.length === 0) return null
  return (
    <ul aria-label="Alertas" className="flex flex-wrap gap-1.5">
      {alertas.map(([texto, tono, Icono]) => (
        <li key={texto}
          className={`inline-flex items-center gap-1.5 rounded-pildora border px-2.5 py-1 text-xs font-bold sm:text-sm ${ESTILO_ALERTA[tono]}`}>
          <Icono aria-hidden="true" className="size-4 shrink-0" />
          {texto}
        </li>
      ))}
    </ul>
  )
}
