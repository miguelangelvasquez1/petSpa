import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Cita } from '../../api/tipos'
import { BotonEnlace, Cargando, Chip, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { ESTADOS_CITA, diaDe, horaDe } from '../../lib/formato'

export function MisCitas() {
  const { data, error, refetch } = useQuery({ queryKey: ['citas'], queryFn: api.misCitas })
  const [ahora] = useState(() => Date.now())
  const proximas = (data ?? []).filter((c) => new Date(c.fin).getTime() >= ahora)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
  const anteriores = (data ?? []).filter((c) => new Date(c.fin).getTime() < ahora)
  return (
    <>
      <Encabezado titulo="Mis citas"><BotonEnlace to="/agendar">+ Agendar</BotonEnlace></Encabezado>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length === 0 ? <Tarjeta className="py-10 text-center text-slate-600">Aún no tienes citas.</Tarjeta>
            : (
              <div className="grid gap-6">
                <Lista titulo="Próximas" citas={proximas} vacio="No tienes citas próximas." />
                {anteriores.length > 0 && <Lista titulo="Anteriores" citas={anteriores} />}
              </div>
            )}
    </>
  )
}

function Lista({ titulo, citas, vacio }: { titulo: string; citas: Cita[]; vacio?: string }) {
  return (
    <section className="grid gap-2" aria-label={titulo}>
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {citas.length === 0 && vacio && <p className="text-sm text-slate-600">{vacio}</p>}
      {citas.map((c) => (
        <Link key={c.id} to={`/citas/${c.id}`} className="block rounded-2xl hover:ring-2 hover:ring-primario">
          <Tarjeta className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{c.mascota.nombre} · {diaDe(c.inicio)}, {horaDe(c.inicio)}</p>
              <p className="text-sm text-slate-600">{c.sede.nombre} · {c.servicios.map((s) => s.nombre).join(' + ')}</p>
            </div>
            <Chip tono={c.estado === 'CONFIRMADA' ? 'exito' : 'neutro'}>{ESTADOS_CITA[c.estado]}</Chip>
          </Tarjeta>
        </Link>
      ))}
    </section>
  )
}
