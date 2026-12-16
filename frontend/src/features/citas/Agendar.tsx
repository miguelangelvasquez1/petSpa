import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock, Hourglass, MapPin, PawPrint, Scissors, StickyNote } from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { ErrorApi, mensajeDe } from '../../api/http'
import type { CanalCita, Mascota, Sede, Servicio } from '../../api/tipos'
import {
  Aviso, Boton, BotonEnlace, CampoLargo, Cargando, Dato, Encabezado, EstadoVacio, FalloCarga, Opcion, Pasos, Tarjeta,
} from '../../components/ui'
import { diaCorto, diaDe, horaDe, pesos, textoTamano } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

const PASOS = ['Mascota', 'Servicios', 'Sede, día y hora', 'Indicaciones', 'Confirmar']

// Estilos locales del asistente (V-23). Solo tokens de index.css.
const LEYENDA = 'mb-2 font-titulo text-lg font-bold text-tinta'
const NOTA = 'text-sm text-tinta-suave'
// Día u hora: texto centrado y el check de `Opcion` en la esquina, así el seleccionado no se parte en dos líneas a 360 px.
const FRANJA = 'relative justify-center px-2 text-center tabular-nums [&>svg]:absolute [&>svg]:top-1 [&>svg]:right-1 [&>svg]:size-3.5'
// Fila elegible con casilla o radio: mismo aspecto que `Opcion`, marcada con `has-checked`.
const FILA = `flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-borde bg-superficie px-3 py-2 text-sm
  text-tinta transition-colors hover:border-primario-300 hover:bg-primario-50
  has-checked:border-primario-600 has-checked:bg-primario-50 has-checked:ring-1 has-checked:ring-primario-600
  has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primario-600`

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
    <div className="mx-auto grid w-full max-w-2xl gap-4">
      <div>
        <Encabezado titulo="Agendar cita" volver={volver} />
        <Pasos actual={paso + 1} total={PASOS.length} titulos={PASOS} />
      </div>
      {aviso && <Aviso tono="alerta">{aviso}</Aviso>}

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
        <Tarjeta className="grid gap-5">
          <CampoLargo
            etiqueta="¿Hay algún detalle extra que debamos tener en cuenta? (opcional)" maxLength={1000} rows={5} value={e.indicaciones}
            ayuda="Tipo de corte, largo, zonas, cuidados especiales, moña o pañoleta. Máximo 1000 caracteres."
            onChange={(ev) => cambiar({ indicaciones: ev.target.value })}
          />
          {personal && (
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium text-tinta">
                ¿Por dónde pidió la cita? <span aria-hidden="true" className="text-error-700">*</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {([['WHATSAPP', 'Por WhatsApp'], ['LOCAL', 'En el local']] as const).map(([valor, texto]) => (
                  <label key={valor} className={FILA}>
                    <input type="radio" name="canal" className="size-5 shrink-0 cursor-pointer accent-primario-600 outline-none"
                      checked={e.canal === valor} onChange={() => cambiar({ canal: valor })} />
                    {texto}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <Botones atras={() => setPaso(2)} seguir={() => setPaso(4)} puedeSeguir={!personal || !!e.canal} />
        </Tarjeta>
      )}
      {paso === 4 && e.mascota && e.sede && e.inicio && (
        <>
          <Resumen e={e} />
          <Puntualidad />
          {reservar.isError && !(reservar.error instanceof ErrorApi && reservar.error.codigo === 'FRANJA_NO_DISPONIBLE') && (
            <Aviso tono="error">{mensajeDe(reservar.error)}</Aviso>
          )}
          <Navegacion separada={false}>
            <Boton variante="secundario" icono={ArrowLeft} onClick={() => setPaso(3)}>Atrás</Boton>
            <Boton icono={Check} cargando={reservar.isPending} onClick={() => reservar.mutate()}>
              {reservar.isPending ? 'Agendando…' : 'Confirmar cita'}
            </Boton>
          </Navegacion>
        </>
      )}
    </div>
  )
}

/**
 * Atrás a la izquierda y la acción principal a la derecha, al final del paso (no fija, para no tapar contenido).
 * En el celular la acción principal ocupa el resto del ancho. `separada`: línea arriba cuando va dentro de la tarjeta.
 */
function Navegacion({ separada = true, children }: { separada?: boolean; children: ReactNode }) {
  return (
    <div className={`grid grid-cols-[auto_1fr] gap-3 sm:flex sm:justify-between ${separada ? 'border-t border-borde pt-4' : ''}`}>
      {children}
    </div>
  )
}

function Botones({ atras, seguir, puedeSeguir }: { atras: () => void; seguir: () => void; puedeSeguir: boolean }) {
  return (
    <Navegacion>
      <Boton variante="secundario" icono={ArrowLeft} onClick={atras}>Atrás</Boton>
      <Boton disabled={!puedeSeguir} onClick={seguir}>
        Continuar<ArrowRight aria-hidden="true" className="size-5 shrink-0" />
      </Boton>
    </Navegacion>
  )
}

function PasoMascota({ mascotas, clienteId, elegida, elegir }:
  { mascotas: Mascota[]; clienteId?: string; elegida?: Mascota; elegir: (m: Mascota) => void }) {
  if (mascotas.length === 0) {
    return (
      <EstadoVacio icono={PawPrint} titulo="Primero registra una mascota."
        accion={<BotonEnlace to={clienteId ? `/mascotas/nueva?clienteId=${clienteId}` : '/mascotas/nueva'}>+ Mascota</BotonEnlace>} />
    )
  }
  return (
    <fieldset className="grid gap-2">
      <legend className={LEYENDA}>¿Para cuál mascota?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {mascotas.map((m) => (
          <Opcion key={m.id} seleccionada={elegida?.id === m.id} onClick={() => elegir(m)} className="min-h-16 text-left">
            <span className="flex items-center gap-3">
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-pildora bg-primario-100 text-primario-700">
                <PawPrint className="size-5" />
              </span>
              <span className="grid min-w-0">
                <span className="truncate text-base font-semibold">{m.nombre}</span>
                <span className={NOTA}>{m.raza} · {textoTamano(m.tamano)}</span>
              </span>
            </span>
          </Opcion>
        ))}
      </div>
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
    <Tarjeta className="grid gap-5">
      <fieldset className="grid gap-2">
        <legend className={LEYENDA}>Servicios para {mascota.nombre} ({textoTamano(mascota.tamano).toLowerCase()})</legend>
        {data.map((s) => {
          const t = tarifa(s)
          const pendiente = !t || t.valor === null
          return (
            <label key={s.id}
              className={`${FILA} ${pendiente ? 'cursor-not-allowed border-dashed bg-fondo text-tinta-suave hover:border-borde hover:bg-fondo' : ''}`}>
              <input type="checkbox" className="size-5 shrink-0 cursor-pointer accent-primario-600 outline-none disabled:cursor-not-allowed"
                disabled={pendiente} checked={marcados.includes(s.id)} onChange={() => alternar(s.id)} />
              <span className="grid min-w-0 flex-1 gap-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-medium">{s.nombre}</span>
                  <span className="ml-auto text-right tabular-nums">{pendiente ? 'Precio por confirmar' : `${pesos(t.valor!)} · ${t.duracionMin} min`}</span>
                </span>
                {s.descripcion && <span className="whitespace-pre-line text-tinta-suave">{s.descripcion}</span>}
              </span>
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

  return (
    <Tarjeta className="grid gap-6">
      <fieldset className="grid gap-2">
        <legend className={LEYENDA}>¿En qué sede?</legend>
        {sedes.data.length === 0 && <p className={NOTA}>Aún no hay sedes disponibles.</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          {sedes.data.map((s) => (
            <Opcion key={s.id} seleccionada={e.sede?.id === s.id} className="text-left"
              onClick={() => cambiar({ sede: s, dia: undefined, inicio: undefined })}>
              <span className="font-semibold">{s.nombre}</span> · <span className="text-tinta-suave">{s.direccion}</span>
            </Opcion>
          ))}
        </div>
      </fieldset>

      {e.sede && (
        <fieldset className="grid gap-2">
          <legend className={LEYENDA}>Días con cupo en {e.sede.nombre}</legend>
          {dias.error ? <Aviso tono="error">{mensajeDe(dias.error)}</Aviso>
            : !dias.data ? <Cargando />
              : dias.data.dias?.length ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {dias.data.dias.map((d) => (
                    <Opcion key={d} seleccionada={e.dia === d} className={FRANJA}
                      onClick={() => cambiar({ dia: d, inicio: undefined })}>{diaCorto(d)}</Opcion>
                  ))}
                </div>
              ) : <p className={NOTA}>Esta sede no tiene cupo en los próximos días. Prueba otra sede.</p>}
        </fieldset>
      )}

      {e.dia && (
        <fieldset className="grid gap-2">
          <legend className={LEYENDA}>Hora de llegada</legend>
          {franjas.error ? <Aviso tono="error">{mensajeDe(franjas.error)}</Aviso>
            : !franjas.data ? <Cargando />
              : franjas.data.franjas?.length ? (
                <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 md:grid-cols-4">
                  {franjas.data.franjas.map((f) => (
                    <Opcion key={f} seleccionada={e.inicio === f} className={FRANJA}
                      onClick={() => cambiar({ inicio: f })}>{horaDe(f)}</Opcion>
                  ))}
                </div>
              ) : <p className={NOTA}>Ya no quedan horas ese día. Elige otro.</p>}
          {franjas.data && (
            <p className="mt-1 flex items-center gap-2 rounded-control bg-fondo px-3 py-2 text-sm text-tinta-suave tabular-nums">
              <Hourglass aria-hidden="true" className="size-4 shrink-0 text-primario-700" />
              Dura {franjas.data.duracionMin} min · {pesos(franjas.data.valorTotal)}
            </p>
          )}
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
    <Tarjeta relleno={false} className="grid gap-0 overflow-hidden">
      <dl className="divide-y divide-borde px-4">
        <Dato icono={PawPrint} titulo="Mascota"><span className="font-semibold">{e.mascota!.nombre}</span></Dato>
        <Dato icono={Scissors} titulo="Servicios">{e.servicios.map((s) => s.nombre).join(' + ')}</Dato>
        <Dato icono={MapPin} titulo="Sede">{e.sede!.nombre} · {e.sede!.direccion}</Dato>
        <Dato icono={CalendarDays} titulo="Fecha">{diaDe(e.inicio!)}</Dato>
        <Dato icono={Clock} titulo="Hora de llegada"><span className="font-semibold tabular-nums">{horaDe(e.inicio!)}</span></Dato>
        <Dato icono={Hourglass} titulo="Recogida aprox."><span className="tabular-nums">{horaDe(recogida)}</span></Dato>
        <Dato icono={StickyNote} titulo="Indicaciones"><span className="whitespace-pre-line">{e.indicaciones.trim() || 'Sin indicaciones'}</span></Dato>
      </dl>
      <dl className="flex items-baseline justify-between gap-3 border-t border-primario-200 bg-primario-50 px-4 py-4">
        <dt className="font-semibold text-primario-800">
          Total
          <span className="block text-sm font-normal">Pagas en el local al recoger a tu mascota</span>
        </dt>
        <dd className="font-titulo text-2xl font-extrabold text-primario-800 tabular-nums">{pesos(total)}</dd>
      </dl>
    </Tarjeta>
  )
}

/** REQ-25: recordatorios de puntualidad. El plazo para cancelar solo se muestra si el negocio ya lo definió. */
function Puntualidad() {
  const { data } = useQuery({ queryKey: ['condiciones'], queryFn: api.condiciones })
  if (!data) return null
  const { anticipacionCancelarH: cancelar } = data
  const condiciones = [
    'Recuerda llegar a la hora elegida.',
    'Cuando te avisemos que está lista, recógela puntualmente.',
    cancelar != null && `Puedes reprogramar o cancelar hasta ${cancelar} horas antes.`,
  ].filter(Boolean)
  return (
    <Aviso tono="info">
      <p className="font-semibold">Puntualidad</p>
      <ul className="mt-1 list-disc pl-5">{condiciones.map((c) => <li key={String(c)}>{c}</li>)}</ul>
      <p className="mt-2">
        El precio corresponde al tamaño registrado de la mascota. Si al recibirla no coincide, se cobra la tarifa del tamaño real.{' '}
        <Link className="font-semibold underline underline-offset-2" to="/terminos" target="_blank">Ver términos y condiciones</Link>
      </p>
    </Aviso>
  )
}
