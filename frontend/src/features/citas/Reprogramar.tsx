import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { ErrorApi, mensajeDe } from '../../api/http'
import type { Cita } from '../../api/tipos'
import { Aviso, Boton, Cargando, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { diaCorto, diaDe, horaDe } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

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
  const opcion = (activa: boolean) =>
    `min-h-11 rounded-xl border px-3 py-2 text-sm ${activa ? 'border-primario bg-primario text-white' : 'border-slate-300 bg-white hover:bg-slate-100'}`

  return (
    <>
      <Encabezado titulo={`Reprogramar la cita de ${cita.mascota.nombre}`} volver={volver} />
      <Tarjeta className="grid gap-4">
        <p className="text-sm text-slate-600">
          Ahora: {diaDe(cita.inicio)} a las {horaDe(cita.inicio)} en {cita.sede.nombre}. Se conservan los servicios y el valor.
        </p>
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-medium">Sede</legend>
          {sedes.data.map((s) => (
            <button key={s.id} type="button" aria-pressed={sedeId === s.id} className={`${opcion(sedeId === s.id)} text-left`}
              onClick={() => { setSedeId(s.id); setDia(undefined); setInicio(undefined) }}>
              <span className="font-medium">{s.nombre}</span> · {s.direccion}
            </button>
          ))}
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-medium">Días con cupo</legend>
          {dias.error ? <Aviso tono="error">{mensajeDe(dias.error)}</Aviso>
            : !dias.data ? <Cargando />
              : dias.data.dias?.length ? (
                <div className="flex flex-wrap gap-2">
                  {dias.data.dias.map((d) => (
                    <button key={d} type="button" aria-pressed={dia === d} className={opcion(dia === d)}
                      onClick={() => { setDia(d); setInicio(undefined) }}>{diaCorto(d)}</button>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-600">Esta sede no tiene cupo en los próximos días.</p>}
        </fieldset>
        {dia && (
          <fieldset className="grid gap-2">
            <legend className="mb-1 font-medium">Hora de llegada</legend>
            {franjas.error ? <Aviso tono="error">{mensajeDe(franjas.error)}</Aviso>
              : !franjas.data ? <Cargando />
                : franjas.data.franjas?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {franjas.data.franjas.map((f) => (
                      <button key={f} type="button" aria-pressed={inicio === f} className={`${opcion(inicio === f)} tabular-nums`}
                        onClick={() => setInicio(f)}>{horaDe(f)}</button>
                    ))}
                  </div>
                ) : <p className="text-sm text-slate-600">Ya no quedan horas ese día.</p>}
          </fieldset>
        )}
        {guardar.isError && <Aviso tono={guardar.error instanceof ErrorApi && guardar.error.codigo === 'FRANJA_NO_DISPONIBLE' ? 'alerta' : 'error'}>
          {mensajeDe(guardar.error)}
        </Aviso>}
        <Boton className="justify-self-start" disabled={!inicio || guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Guardando…' : 'Confirmar nueva hora'}
        </Boton>
      </Tarjeta>
    </>
  )
}
