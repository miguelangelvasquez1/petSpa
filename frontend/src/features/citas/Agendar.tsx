import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { ErrorApi, mensajeDe } from '../../api/http'
import type { CanalCita, Mascota, Sede, Servicio } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, CampoLargo, Cargando, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { diaCorto, diaDe, horaDe, pesos, textoTamano } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

const PASOS = ['Mascota', 'Servicios', 'Sede, día y hora', 'Indicaciones', 'Confirmar'] as const

interface Eleccion {
  mascota?: Mascota
  servicios: Servicio[]
  sede?: Sede
  dia?: string
  inicio?: string
  indicaciones: string
  canal?: CanalCita
}

/**
 * HU-5 (cliente) y HU-6 (personal, en /clientes/:id/agendar): mascota, servicios, sede, día y hora (sin elegir
 * trabajador), indicaciones (HU-16) y confirmación.
 */
export function Agendar() {
  const clienteId = useParams().id
  const personal = useSesion()!.usuario.rol !== 'CLIENTE'
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const [paso, setPaso] = useState(0)
  const [e, setE] = useState<Eleccion>({ servicios: [], indicaciones: '' })
  const [aviso, setAviso] = useState<string | null>(null)
  const cambiar = (parcial: Partial<Eleccion>) => setE((actual) => ({ ...actual, ...parcial }))

  const mascotas = useQuery({
    queryKey: clienteId ? ['mascotas', 'de', Number(clienteId)] : ['mascotas', 'mias'],
    queryFn: () => (clienteId ? api.mascotasDe(Number(clienteId)) : api.misMascotas()),
  })
  const reservar = useMutation({
    mutationFn: () => api.reservar({
      mascotaId: e.mascota!.id, servicioIds: e.servicios.map((s) => s.id), sedeId: e.sede!.id, inicio: e.inicio!,
      indicaciones: e.indicaciones.trim() || null, ...(personal ? { canal: e.canal } : {}),
    }),
    onSuccess: async (cita) => {
      await consultas.invalidateQueries({ queryKey: ['citas'] })
      navegar(`/citas/${cita.id}?nueva=1`)
    },
    onError: async (error) => {
      // HU-5 escenario 2: alguien tomó la franja antes; se vuelve a la elección de hora con la lista actualizada.
      if (error instanceof ErrorApi && error.codigo === 'FRANJA_NO_DISPONIBLE') {
        setAviso(error.message)
        cambiar({ inicio: undefined })
        await consultas.invalidateQueries({ queryKey: ['disponibilidad'] })
        setPaso(2)
      }
    },
  })

  const volver = clienteId ? `/clientes/${clienteId}` : '/inicio'
  if (mascotas.error) return <FalloCarga mensaje={mensajeDe(mascotas.error)} reintentar={mascotas.refetch} />
  if (!mascotas.data) return <Cargando />

  return (
    <>
      <Encabezado titulo="Agendar cita" volver={volver} />
      <ol aria-label="Pasos" className="mb-4 flex flex-wrap gap-2 text-sm">
        {PASOS.map((nombre, i) => (
          <li key={nombre} aria-current={i === paso ? 'step' : undefined}
            className={`rounded-full px-3 py-1 ${i === paso ? 'bg-primario text-white' : i < paso ? 'bg-teal-50 text-primario' : 'bg-slate-100 text-slate-600'}`}>
            {i + 1}. {nombre}
          </li>
        ))}
      </ol>
      {aviso && <div className="mb-3"><Aviso tono="alerta">{aviso}</Aviso></div>}

      {paso === 0 && (
        <PasoMascota mascotas={mascotas.data} clienteId={clienteId} elegida={e.mascota}
          elegir={(mascota) => { cambiar({ mascota, servicios: [], sede: undefined, dia: undefined, inicio: undefined }); setPaso(1) }} />
      )}
      {paso === 1 && e.mascota && (
        <PasoServicios mascota={e.mascota} elegidos={e.servicios} atras={() => setPaso(0)}
          seguir={(servicios) => { cambiar({ servicios, dia: undefined, inicio: undefined }); setPaso(2) }} />
      )}
      {paso === 2 && e.mascota && (
        <PasoHorario eleccion={e} cambiar={cambiar} atras={() => setPaso(1)} seguir={() => { setAviso(null); setPaso(3) }} />
      )}
      {paso === 3 && (
        <Tarjeta className="grid gap-4">
          <CampoLargo
            etiqueta="¿Qué quieres que le hagamos? (opcional)" maxLength={1000} rows={5} value={e.indicaciones}
            ayuda="Tipo de corte, largo, zonas, cuidados especiales, moña o pañoleta. Máximo 1000 caracteres."
            onChange={(ev) => cambiar({ indicaciones: ev.target.value })}
          />
          {personal && (
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium">¿Por dónde pidió la cita? <span aria-hidden="true" className="text-red-700">*</span></legend>
              {([['WHATSAPP', 'Por WhatsApp'], ['LOCAL', 'En el local']] as const).map(([valor, texto]) => (
                <label key={valor} className="flex min-h-11 items-center gap-3 text-sm">
                  <input type="radio" name="canal" className="size-5 accent-primario" checked={e.canal === valor} onChange={() => cambiar({ canal: valor })} />
                  {texto}
                </label>
              ))}
            </fieldset>
          )}
          <Botones atras={() => setPaso(2)} seguir={() => setPaso(4)} puedeSeguir={!personal || !!e.canal} />
        </Tarjeta>
      )}
      {paso === 4 && e.mascota && e.sede && e.inicio && (
        <Tarjeta className="grid gap-4">
          <Resumen e={e} />
          {reservar.isError && !(reservar.error instanceof ErrorApi && reservar.error.codigo === 'FRANJA_NO_DISPONIBLE') && (
            <Aviso tono="error">{mensajeDe(reservar.error)}</Aviso>
          )}
          <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" onClick={() => setPaso(3)}>Atrás</Boton>
            <Boton disabled={reservar.isPending} onClick={() => reservar.mutate()}>{reservar.isPending ? 'Agendando…' : 'Confirmar cita'}</Boton>
          </div>
        </Tarjeta>
      )}
    </>
  )
}

function Botones({ atras, seguir, puedeSeguir }: { atras: () => void; seguir: () => void; puedeSeguir: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Boton variante="secundario" onClick={atras}>Atrás</Boton>
      <Boton disabled={!puedeSeguir} onClick={seguir}>Continuar</Boton>
    </div>
  )
}

function PasoMascota({ mascotas, clienteId, elegida, elegir }:
  { mascotas: Mascota[]; clienteId?: string; elegida?: Mascota; elegir: (m: Mascota) => void }) {
  if (mascotas.length === 0) {
    return (
      <Tarjeta className="grid justify-items-center gap-3 py-8 text-center">
        <p>Primero registra una mascota.</p>
        <BotonEnlace to={clienteId ? `/mascotas/nueva?clienteId=${clienteId}` : '/mascotas/nueva'}>+ Mascota</BotonEnlace>
      </Tarjeta>
    )
  }
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-medium">¿Para cuál mascota?</legend>
      {mascotas.map((m) => (
        <button key={m.id} type="button" onClick={() => elegir(m)} aria-pressed={elegida?.id === m.id}
          className="flex min-h-14 items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 text-left hover:bg-slate-50 aria-pressed:border-primario">
          <span className="font-medium">{m.nombre}</span>
          <span className="text-sm text-slate-600">{m.raza} · {textoTamano(m.tamano)}</span>
        </button>
      ))}
    </fieldset>
  )
}

function PasoServicios({ mascota, elegidos, atras, seguir }:
  { mascota: Mascota; elegidos: Servicio[]; atras: () => void; seguir: (s: Servicio[]) => void }) {
  const { data, error, refetch } = useQuery({ queryKey: ['servicios', 'activos'], queryFn: () => api.servicios() })
  const [marcados, setMarcados] = useState<number[]>(elegidos.map((s) => s.id))
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  const tarifa = (s: Servicio) => s.tarifas.find((t) => t.tamano === mascota.tamano)
  const alternar = (id: number) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
  return (
    <Tarjeta className="grid gap-3">
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium">Servicios para {mascota.nombre} ({textoTamano(mascota.tamano).toLowerCase()})</legend>
        {data.map((s) => {
          const t = tarifa(s)
          const pendiente = !t || t.valor === null
          return (
            <label key={s.id} className={`flex min-h-11 items-center gap-3 text-sm ${pendiente ? 'text-slate-500' : ''}`}>
              <input type="checkbox" className="size-5 shrink-0 accent-primario" disabled={pendiente}
                checked={marcados.includes(s.id)} onChange={() => alternar(s.id)} />
              <span className="flex-1">{s.nombre}</span>
              <span className="tabular-nums">{pendiente ? 'Precio por confirmar' : `${pesos(t.valor!)} · ${t.duracionMin} min`}</span>
            </label>
          )
        })}
      </fieldset>
      <Botones atras={atras} puedeSeguir={marcados.length > 0}
        seguir={() => seguir(data.filter((s) => marcados.includes(s.id)))} />
    </Tarjeta>
  )
}

function PasoHorario({ eleccion: e, cambiar, atras, seguir }:
  { eleccion: Eleccion; cambiar: (p: Partial<Eleccion>) => void; atras: () => void; seguir: () => void }) {
  const ids = e.servicios.map((s) => s.id)
  const sedes = useQuery({ queryKey: ['sedes', 'activas'], queryFn: () => api.sedes() })
  const dias = useQuery({
    queryKey: ['disponibilidad', e.mascota!.id, ids, e.sede?.id],
    queryFn: () => api.disponibilidad(e.mascota!.id, ids, e.sede!.id),
    enabled: !!e.sede,
  })
  const franjas = useQuery({
    queryKey: ['disponibilidad', e.mascota!.id, ids, e.sede?.id, e.dia],
    queryFn: () => api.disponibilidad(e.mascota!.id, ids, e.sede!.id, e.dia),
    enabled: !!e.sede && !!e.dia,
  })
  if (sedes.error) return <FalloCarga mensaje={mensajeDe(sedes.error)} reintentar={sedes.refetch} />
  if (!sedes.data) return <Cargando />

  const opcion = (activa: boolean) =>
    `min-h-11 rounded-xl border px-3 py-2 text-sm ${activa ? 'border-primario bg-primario text-white' : 'border-slate-300 bg-white hover:bg-slate-100'}`
  return (
    <Tarjeta className="grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium">¿En qué sede?</legend>
        {sedes.data.length === 0 && <p className="text-sm text-slate-600">Aún no hay sedes disponibles.</p>}
        {sedes.data.map((s) => (
          <button key={s.id} type="button" aria-pressed={e.sede?.id === s.id}
            onClick={() => cambiar({ sede: s, dia: undefined, inicio: undefined })}
            className={`${opcion(e.sede?.id === s.id)} text-left`}>
            <span className="font-medium">{s.nombre}</span> · {s.direccion}
          </button>
        ))}
      </fieldset>

      {e.sede && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-medium">Días con cupo en {e.sede.nombre}</legend>
          {dias.error ? <Aviso tono="error">{mensajeDe(dias.error)}</Aviso>
            : !dias.data ? <Cargando />
              : dias.data.dias?.length ? (
                <div className="flex flex-wrap gap-2">
                  {dias.data.dias.map((d) => (
                    <button key={d} type="button" aria-pressed={e.dia === d} className={opcion(e.dia === d)}
                      onClick={() => cambiar({ dia: d, inicio: undefined })}>{diaCorto(d)}</button>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-600">Esta sede no tiene cupo en los próximos días. Prueba otra sede.</p>}
        </fieldset>
      )}

      {e.dia && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-medium">Hora de llegada</legend>
          {franjas.error ? <Aviso tono="error">{mensajeDe(franjas.error)}</Aviso>
            : !franjas.data ? <Cargando />
              : franjas.data.franjas?.length ? (
                <div className="flex flex-wrap gap-2">
                  {franjas.data.franjas.map((f) => (
                    <button key={f} type="button" aria-pressed={e.inicio === f} className={`${opcion(e.inicio === f)} tabular-nums`}
                      onClick={() => cambiar({ inicio: f })}>{horaDe(f)}</button>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-600">Ya no quedan horas ese día. Elige otro.</p>}
          {franjas.data && <p className="text-sm text-slate-600">Dura {franjas.data.duracionMin} min · {pesos(franjas.data.valorTotal)}</p>}
        </fieldset>
      )}
      <Botones atras={atras} seguir={seguir} puedeSeguir={!!e.inicio} />
    </Tarjeta>
  )
}

function Resumen({ e }: { e: Eleccion }) {
  const minutos = e.servicios.reduce((total, s) => total + (s.tarifas.find((t) => t.tamano === e.mascota!.tamano)?.duracionMin ?? 0), 0)
  const total = e.servicios.reduce((suma, s) => suma + (s.tarifas.find((t) => t.tamano === e.mascota!.tamano)?.valor ?? 0), 0)
  const recogida = new Date(new Date(e.inicio!).getTime() + minutos * 60_000).toISOString()
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
      <dt className="text-slate-600">Mascota</dt><dd>{e.mascota!.nombre}</dd>
      <dt className="text-slate-600">Servicios</dt><dd>{e.servicios.map((s) => s.nombre).join(' + ')}</dd>
      <dt className="text-slate-600">Sede</dt><dd>{e.sede!.nombre} · {e.sede!.direccion}</dd>
      <dt className="text-slate-600">Fecha</dt><dd>{diaDe(e.inicio!)}</dd>
      <dt className="text-slate-600">Hora de llegada</dt><dd>{horaDe(e.inicio!)}</dd>
      <dt className="text-slate-600">Recogida aprox.</dt><dd>{horaDe(recogida)}</dd>
      <dt className="text-slate-600">Indicaciones</dt><dd className="whitespace-pre-line">{e.indicaciones.trim() || 'Sin indicaciones'}</dd>
      <dt className="text-slate-600">Total</dt><dd className="font-semibold">{pesos(total)}</dd>
      <Puntualidad />
    </dl>
  )
}

/** REQ-25: condiciones de puntualidad vigentes. Las que el negocio aún no define no se muestran. */
function Puntualidad() {
  const { data } = useQuery({ queryKey: ['condiciones'], queryFn: api.condiciones })
  if (!data) return null
  const { toleranciaLlegadaMin: tolerancia, plazoRecogidaMin: plazo, anticipacionCancelarH: cancelar } = data
  const condiciones = [
    tolerancia != null && `Puedes llegar hasta ${tolerancia} min después de la hora.`,
    plazo != null && `Cuando te avisemos que está lista, tienes ${plazo} min para recogerla.`,
    cancelar != null && `Puedes reprogramar o cancelar hasta ${cancelar} horas antes.`,
  ].filter(Boolean)
  if (condiciones.length === 0) return null
  return (
    <>
      <dt className="text-slate-600">Puntualidad</dt>
      <dd><ul className="list-disc pl-5">{condiciones.map((c) => <li key={String(c)}>{c}</li>)}</ul></dd>
    </>
  )
}
