import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { CitaPersonal } from '../../api/tipos'
import { Aviso, Campo, Cargando, Chip, Encabezado, FalloCarga, Seleccion, Tarjeta } from '../../components/ui'
import { ESTADOS_CITA, diaCorto, horaDe, hoy, textoTamano } from '../../lib/formato'
import { PendientesRecoger } from './PendientesRecoger'

/**
 * HU-8: citas del día ordenadas por hora, con los datos y alertas de cada mascota. HU-17: búsqueda por código,
 * mascota, propietario o celular. HU-12: alerta si un aviso de WhatsApp no salió. HU-13: pendientes de recoger.
 */
export function AgendaDia() {
  const [parametros, setParametros] = useSearchParams()
  const fecha = parametros.get('fecha') ?? hoy()
  const sedeElegida = parametros.get('sede')
  const [busqueda, setBusqueda] = useState('')
  const termino = busqueda.trim()

  const sedes = useQuery({ queryKey: ['sedes', 'activas'], queryFn: () => api.sedes() })
  const agenda = useQuery({
    queryKey: ['agenda', fecha, sedeElegida],
    queryFn: () => api.agenda(fecha, sedeElegida ? Number(sedeElegida) : undefined),
    refetchInterval: 60_000,
  })
  const resultados = useQuery({
    queryKey: ['agenda', 'buscar', fecha, termino],
    queryFn: () => api.buscarCitas(termino, fecha),
    enabled: termino.length >= 2,
  })
  const cambiar = (clave: string, valor: string | null) => {
    const nuevos = new URLSearchParams(parametros)
    if (valor) nuevos.set(clave, valor)
    else nuevos.delete(clave)
    setParametros(nuevos, { replace: true })
  }
  // Sin sede elegida, la API usa la sede donde trabaja quien consulta (o todas): se refleja en el selector.
  const sedeMostrada = sedeElegida ?? (agenda.data?.sedeId ? String(agenda.data.sedeId) : '')

  return (
    <>
      <Encabezado titulo="Agenda del día" />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Fecha" type="date" value={fecha} onChange={(e) => cambiar('fecha', e.target.value || null)} />
        <Seleccion etiqueta="Sede" value={sedeMostrada} onChange={(e) => cambiar('sede', e.target.value || null)}>
          <option value="">Todas las sedes</option>
          {sedes.data?.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
        </Seleccion>
        <div className="sm:col-span-2">
          <Campo etiqueta="Buscar cita" type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            ayuda="Código de la cita, nombre de la mascota o del propietario, o celular." />
        </div>
      </div>

      {termino.length >= 2 ? (
        <section aria-label="Resultados de la búsqueda" className="grid gap-2">
          <h2 className="text-lg font-semibold">Resultados del {diaCorto(fecha)}</h2>
          {resultados.error ? <Aviso tono="error">{mensajeDe(resultados.error)}</Aviso>
            : !resultados.data ? <Cargando />
              : resultados.data.length === 0 ? <p className="text-sm text-slate-600">No hay citas que coincidan ese día.</p>
                : resultados.data.map((c) => <FilaCita key={c.id} cita={c} />)}
        </section>
      ) : agenda.error ? <FalloCarga mensaje={mensajeDe(agenda.error)} reintentar={agenda.refetch} />
        : !agenda.data ? <Cargando />
          : (
            <>
              <PendientesRecoger sedeId={agenda.data.sedeId ?? undefined} />
              <section aria-label="Citas del día" className="grid gap-2">
                {agenda.data.citas.length === 0
                  ? <Tarjeta className="py-10 text-center text-slate-600">No hay citas este día.</Tarjeta>
                  : agenda.data.citas.map((c) => <FilaCita key={c.id} cita={c} />)}
              </section>
            </>
          )}
    </>
  )
}

const TONO_ESTADO: Record<string, 'exito' | 'alerta' | 'neutro'> = {
  CONFIRMADA: 'neutro', RECIBIDA: 'alerta', EN_ATENCION: 'alerta', LISTA_PARA_RECOGER: 'exito',
  ENTREGADA: 'neutro', CANCELADA: 'neutro', NO_ASISTIO: 'neutro',
}

function FilaCita({ cita: c }: { cita: CitaPersonal }) {
  const inactiva = c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO'
  return (
    <Link to={`/agenda/citas/${c.id}`} className="block rounded-2xl hover:ring-2 hover:ring-primario">
      <Tarjeta className={`grid gap-2 ${inactiva ? 'opacity-60' : ''}`}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-20 font-semibold tabular-nums">{horaDe(c.inicio)}</p>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{c.mascota.nombre} <span className="font-normal text-slate-600">· {c.mascota.raza} · {textoTamano(c.mascota.tamano)}</span></p>
            <p className="text-sm text-slate-600">{c.cliente.nombre} · {c.servicios.map((s) => s.nombre).join(' + ')} · {c.sede.nombre}</p>
          </div>
          <Chip tono={TONO_ESTADO[c.estado]}>{ESTADOS_CITA[c.estado]}</Chip>
        </div>
        <Alertas cita={c} />
      </Tarjeta>
    </Link>
  )
}

/** Alertas internas para el personal (Ley 1581: nunca se muestran al cliente). */
export function Alertas({ cita: c }: { cita: CitaPersonal }) {
  const alertas: [string, 'error' | 'alerta'][] = []
  if (c.mascota.noAdmitir) alertas.push(['No admitir', 'error'])
  if (c.mascota.agresiva) alertas.push(['Agresiva', 'error'])
  if (c.cliente.propietarioComplicado) alertas.push(['Propietario complicado', 'alerta'])
  if (c.mascota.vacunacionVencida) alertas.push(['Vacuna vencida', 'alerta'])
  if (c.mascota.desparasitacionVencida) alertas.push(['Desparasitación vencida', 'alerta'])
  if (c.llegadaTarde) alertas.push(['Llega tarde', 'alerta'])
  if (c.avisosFallidos.length > 0) alertas.push(['WhatsApp sin enviar', 'error'])
  if (alertas.length === 0) return null
  return (
    <ul aria-label="Alertas" className="flex flex-wrap gap-1">
      {alertas.map(([texto, tono]) => <li key={texto}><Chip tono={tono}>{texto}</Chip></li>)}
    </ul>
  )
}
