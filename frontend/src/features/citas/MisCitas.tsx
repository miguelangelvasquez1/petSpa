import { useQuery } from '@tanstack/react-query'
import { CalendarX, ChevronRight, MapPin, PawPrint, Plus, Scissors, Timer } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Cita } from '../../api/tipos'
import { BotonEnlace, Cargando, Encabezado, EstadoCita, EstadoVacio, FalloCarga, TarjetaEnlace } from '../../components/ui'
import { diaDe, horaDe } from '../../lib/formato'

// Partes de la fecha para la insignia de calendario (solo presentación, en la zona del negocio).
const ZONA = 'America/Bogota'
const formatoMes = new Intl.DateTimeFormat('es-CO', { month: 'short', timeZone: ZONA })
const formatoNumero = new Intl.DateTimeFormat('es-CO', { day: 'numeric', timeZone: ZONA })
const formatoSemana = new Intl.DateTimeFormat('es-CO', { weekday: 'short', timeZone: ZONA })

export function MisCitas() {
  const { data, error, refetch } = useQuery({ queryKey: ['citas'], queryFn: api.misCitas })
  const [ahora] = useState(() => Date.now())
  const proximas = (data ?? []).filter((c) => new Date(c.fin).getTime() >= ahora)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
  const anteriores = (data ?? []).filter((c) => new Date(c.fin).getTime() < ahora)
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Encabezado titulo="Mis citas">
        <BotonEnlace to="/agendar" icono={Plus}><span className="sr-only">+ </span>Agendar</BotonEnlace>
      </Encabezado>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length === 0 ? <EstadoVacio icono={CalendarX} titulo="Aún no tienes citas." />
            : (
              <div className="grid gap-8">
                <Lista titulo="Próximas" citas={proximas} vacio="No tienes citas próximas." />
                {anteriores.length > 0 && <Lista titulo="Anteriores" citas={anteriores} pasadas />}
              </div>
            )}
    </div>
  )
}

function Lista({ titulo, citas, vacio, pasadas = false }: { titulo: string; citas: Cita[]; vacio?: string; pasadas?: boolean }) {
  return (
    <section className="grid gap-3" aria-label={titulo}>
      <h2 className="font-titulo text-lg font-bold text-tinta">{titulo}</h2>
      {citas.length === 0 && vacio && (
        <p className="rounded-tarjeta border border-dashed border-borde bg-superficie px-4 py-6 text-center text-sm text-tinta-suave">{vacio}</p>
      )}
      {citas.map((c) => <TarjetaCita key={c.id} cita={c} pasada={pasadas} />)}
    </section>
  )
}

function TarjetaCita({ cita: c, pasada }: { cita: Cita; pasada: boolean }) {
  const fecha = new Date(c.inicio)
  return (
    <TarjetaEnlace to={`/citas/${c.id}`} tono={pasada ? 'apagada' : 'normal'} className="flex items-center gap-3 sm:gap-4">
      <span aria-hidden="true"
        className={`grid w-14 shrink-0 justify-items-center rounded-control border py-1.5 leading-tight sm:w-16
          ${pasada ? 'border-borde bg-superficie text-tinta-suave' : 'border-primario-200 bg-primario-50 text-primario-800'}`}>
        <span className="text-xs font-semibold uppercase">{formatoMes.format(fecha).replace('.', '')}</span>
        <span className="font-titulo text-2xl font-extrabold tabular-nums">{formatoNumero.format(fecha)}</span>
        <span className="text-xs">{formatoSemana.format(fecha).replace('.', '')}</span>
      </span>
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="font-titulo text-lg font-bold text-tinta tabular-nums">
            <span className="sr-only">{diaDe(c.inicio)}, </span>{horaDe(c.inicio)}
          </p>
          <EstadoCita estado={c.estado} />
        </div>
        {!!c.retrasoMin && c.estado === 'CONFIRMADA' && !pasada && (
          <p className="flex items-center gap-2 text-sm font-semibold text-alerta-800">
            <Timer aria-hidden="true" className="size-4 shrink-0" />Retraso de unos {c.retrasoMin} min
          </p>
        )}
        <p className="flex min-w-0 items-center gap-2 font-semibold text-tinta">
          <PawPrint aria-hidden="true" className="size-4 shrink-0 text-primario-700" />
          <span className="truncate">{c.mascota.nombre}</span>
        </p>
        <p className="flex min-w-0 items-start gap-2 text-sm text-tinta-suave">
          <Scissors aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-break-word">{c.servicios.map((s) => s.nombre).join(' + ')}</span>
        </p>
        <p className="flex min-w-0 items-start gap-2 text-sm text-tinta-suave">
          <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-break-word">{c.sede.nombre}</span>
        </p>
      </div>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-tinta-suave" />
    </TarjetaEnlace>
  )
}
