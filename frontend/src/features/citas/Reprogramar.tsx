import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Check } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { ErrorApi, mensajeDe } from '../../api/http'
import type { Cita } from '../../api/tipos'
import { Aviso, Boton, Cargando, Encabezado, FalloCarga, Opcion, Tarjeta } from '../../components/ui'
import { diaCorto, diaDe, horaDe } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

// Selector de sede, día y hora: mismo patrón que Agendar (V-23). Estilos locales, solo tokens de index.css.
const LEYENDA = 'mb-2 font-titulo text-lg font-bold text-tinta'
const NOTA = 'text-sm text-tinta-suave'
// Día u hora: texto centrado y el check de `Opcion` en la esquina, así el seleccionado no se parte en dos líneas a 360 px.
const FRANJA = 'relative justify-center px-2 text-center tabular-nums [&>svg]:absolute [&>svg]:top-1 [&>svg]:right-1 [&>svg]:size-3.5'

/** HU-7: mover una cita confirmada a otro día, hora o sede, con los mismos servicios. */
export function Reprogramar() {
  const id = Number(useParams().id)
  const { data, error, refetch } = useQuery({ queryKey: ['citas', id], queryFn: () => api.cita(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  return data ? <Formulario cita={data} /> : <Cargando />
}

function Formulario({ cita }: { cita: Cita }) {
  const personal = useSesion()!.usuario.rol !== 'CLIENTE'
  const volver = personal ? `/agenda/citas/${cita.id}` : `/citas/${cita.id}`
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const [sedeId, setSedeId] = useState(cita.sede.id)
  const [dia, setDia] = useState<string>()
  const [inicio, setInicio] = useState<string>()

  const sedes = useQuery({ queryKey: ['sedes', 'activas'], queryFn: () => api.sedes() })
  const dias = useQuery({
    queryKey: ['disponibilidad', 'cita', cita.id, sedeId],
    queryFn: () => api.disponibilidadCita(cita.id, sedeId),
  })
  const franjas = useQuery({
    queryKey: ['disponibilidad', 'cita', cita.id, sedeId, dia],
    queryFn: () => api.disponibilidadCita(cita.id, sedeId, dia),
    enabled: !!dia,
  })
  const guardar = useMutation({
    mutationFn: () => api.reprogramar(cita.id, inicio!, sedeId),
    onSuccess: async () => {
      await consultas.invalidateQueries({ queryKey: ['citas'] })
      await consultas.invalidateQueries({ queryKey: ['agenda'] })
      navegar(`${volver}?reprogramada=1`, { replace: true })
    },
    onError: async (error) => {
      if (error instanceof ErrorApi && error.codigo === 'FRANJA_NO_DISPONIBLE') {
        setInicio(undefined)
        await consultas.invalidateQueries({ queryKey: ['disponibilidad', 'cita', cita.id] })
      }
    },
  })

  if (sedes.error) return <FalloCarga mensaje={mensajeDe(sedes.error)} reintentar={sedes.refetch} />
  if (!sedes.data) return <Cargando />

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4">
      <Encabezado titulo={`Reprogramar la cita de ${cita.mascota.nombre}`} volver={volver} />
      <Tarjeta className="grid gap-6">
        <p className="flex items-start gap-2 rounded-control bg-fondo px-3 py-2 text-sm text-tinta-suave">
          <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primario-700" />
          <span>Ahora: {diaDe(cita.inicio)} a las {horaDe(cita.inicio)} en {cita.sede.nombre}. Se conservan los servicios y el valor.</span>
        </p>
        <fieldset className="grid gap-2">
          <legend className={LEYENDA}>Sede</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {sedes.data.map((s) => (
              <Opcion key={s.id} seleccionada={sedeId === s.id} className="text-left"
                onClick={() => { setSedeId(s.id); setDia(undefined); setInicio(undefined) }}>
                <span className="font-semibold">{s.nombre}</span> · <span className="text-tinta-suave">{s.direccion}</span>
              </Opcion>
            ))}
          </div>
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className={LEYENDA}>Días con cupo</legend>
          {dias.error ? <Aviso tono="error">{mensajeDe(dias.error)}</Aviso>
            : !dias.data ? <Cargando />
              : dias.data.dias?.length ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {dias.data.dias.map((d) => (
                    <Opcion key={d} seleccionada={dia === d} className={FRANJA}
                      onClick={() => { setDia(d); setInicio(undefined) }}>{diaCorto(d)}</Opcion>
                  ))}
                </div>
              ) : <p className={NOTA}>Esta sede no tiene cupo en los próximos días.</p>}
        </fieldset>
        {dia && (
          <fieldset className="grid gap-2">
            <legend className={LEYENDA}>Hora de llegada</legend>
            {franjas.error ? <Aviso tono="error">{mensajeDe(franjas.error)}</Aviso>
              : !franjas.data ? <Cargando />
                : franjas.data.franjas?.length ? (
                  <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 md:grid-cols-4">
                    {franjas.data.franjas.map((f) => (
                      <Opcion key={f} seleccionada={inicio === f} className={FRANJA}
                        onClick={() => setInicio(f)}>{horaDe(f)}</Opcion>
                    ))}
                  </div>
                ) : <p className={NOTA}>Ya no quedan horas ese día.</p>}
          </fieldset>
        )}
        {guardar.isError && <Aviso tono={guardar.error instanceof ErrorApi && guardar.error.codigo === 'FRANJA_NO_DISPONIBLE' ? 'alerta' : 'error'}>
          {mensajeDe(guardar.error)}
        </Aviso>}
        <div className="grid border-t border-borde pt-4 sm:flex sm:justify-end">
          <Boton icono={Check} disabled={!inicio} cargando={guardar.isPending} onClick={() => guardar.mutate()}>
            {guardar.isPending ? 'Guardando…' : 'Confirmar nueva hora'}
          </Boton>
        </div>
      </Tarjeta>
    </div>
  )
}
