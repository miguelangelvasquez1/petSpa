import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  BellRing, CalendarClock, CircleCheck, CircleDashed, CircleX, Clock, FilePen, Hourglass, KeyRound, MessageCircle,
  MessageSquareText, RefreshCw, Save, Settings2, Syringe, TriangleAlert,
} from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { EstadoPlantilla, Parametro, Plantilla } from '../../api/tipos'
import { Aviso, Boton, Campo, CampoLargo, Cargando, Chip, Encabezado, FalloCarga, Seleccion, Tarjeta } from '../../components/ui'

/** HU-15: conexión de WhatsApp, plazos de puntualidad (parámetros) y plantillas de mensaje. */
export function Configuracion() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Encabezado titulo="Configuración" />
      <div className="grid gap-8">
        <Canal />
        <Parametros />
        <Plantillas />
      </div>
    </div>
  )
}

/** Cuadro con el ícono de una sección o tarjeta (mismo estilo que V-28). */
function IconoTitulo({ icono: Icono }: { icono: LucideIcon }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-primario-50 text-primario-700">
      <Icono aria-hidden="true" className="size-4.5" />
    </span>
  )
}

const CONEXION = { CONECTADO: ['Conectado', 'exito'], NO_CONFIGURADO: ['Sin configurar', 'alerta'], ERROR: ['Error', 'error'] } as const
const ICONO_CONEXION = { CONECTADO: CircleCheck, NO_CONFIGURADO: TriangleAlert, ERROR: CircleX }
const CANALES = { CLOUD_API: 'WhatsApp Cloud API (Meta)', MANUAL: 'Envío manual con enlace', LOG: 'Modo de prueba (sin envío)' }

function Canal() {
  const { data, error, refetch, isFetching } = useQuery({ queryKey: ['canal'], queryFn: api.estadoCanal })
  const IconoConexion = data ? ICONO_CONEXION[data.conexion] : null
  return (
    <section aria-labelledby="titulo-canal">
      <Tarjeta className="grid gap-3">
        <h2 id="titulo-canal" className="flex items-center gap-2 text-lg font-bold text-tinta">
          <IconoTitulo icono={MessageCircle} />WhatsApp
        </h2>
        {error ? <Aviso tono="error">{mensajeDe(error)}</Aviso>
          : !data ? <Cargando />
            : (
              <div className="grid gap-1 rounded-control border border-borde bg-fondo p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 font-semibold text-tinta">{CANALES[data.canal]}</span>
                  <Chip tono={CONEXION[data.conexion][1]}>
                    {IconoConexion && <IconoConexion aria-hidden="true" className="size-3.5 shrink-0" />}
                    {CONEXION[data.conexion][0]}
                  </Chip>
                </div>
                <p className="text-sm text-tinta-suave">{data.detalle}</p>
              </div>
            )}
        <p className="flex items-start gap-2 text-sm text-tinta-suave">
          <KeyRound aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-break-word">
            Las credenciales se guardan como variables de entorno del servidor (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID), no en esta pantalla.
          </span>
        </p>
        <Boton variante="secundario" icono={RefreshCw} className="justify-self-start" disabled={isFetching} onClick={() => refetch()}>
          {isFetching ? 'Verificando…' : 'Verificar conexión'}
        </Boton>
      </Tarjeta>
    </section>
  )
}

const UNIDAD: Record<string, string> = {
  ANTICIPACION_MINIMA_MIN: 'minutos', DIAS_VISIBLES: 'días', TOLERANCIA_LLEGADA_MIN: 'minutos', PLAZO_RECOGIDA_MIN: 'minutos',
  ANTICIPACION_CANCELAR_H: 'horas', ANTICIPACION_RECORDATORIO_H: 'horas',
}

/** Agrupación visual de los parámetros por tema. Lo que no esté aquí cae en «Otras reglas». */
const GRUPOS: { titulo: string; icono: LucideIcon; claves: string[] }[] = [
  { titulo: 'Agenda en línea', icono: CalendarClock, claves: ['ANTICIPACION_MINIMA_MIN', 'DIAS_VISIBLES'] },
  { titulo: 'Llegada y recogida', icono: Clock, claves: ['TOLERANCIA_LLEGADA_MIN', 'PLAZO_RECOGIDA_MIN'] },
  { titulo: 'Cancelación y recordatorios', icono: BellRing, claves: ['ANTICIPACION_CANCELAR_H', 'ANTICIPACION_RECORDATORIO_H'] },
  { titulo: 'Carnet de vacunación', icono: Syringe, claves: ['CARNET_BLOQUEA_AGENDA'] },
]

function Parametros() {
  const consultas = useQueryClient()
  const { data, error, refetch } = useQuery({ queryKey: ['parametros'], queryFn: api.parametros })
  const [cambios, setCambios] = useState<Record<string, string>>({})
  const guardar = useMutation({
    mutationFn: () => api.guardarParametros(Object.fromEntries(Object.entries(cambios).map(([k, v]) => [k, v.trim() || null]))),
    onSuccess: (nuevos) => {
      consultas.setQueryData(['parametros'], nuevos)
      void consultas.invalidateQueries({ queryKey: ['condiciones'] })
      setCambios({})
    },
  })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  const valor = (p: Parametro) => cambios[p.clave] ?? p.valor ?? ''
  const cambiar = (clave: string, v: string) => setCambios((c) => ({ ...c, [clave]: v }))
  const editables = data.filter((p) => p.editable)
  const agrupadas = new Set(GRUPOS.flatMap((g) => g.claves))
  const grupos = [
    ...GRUPOS.map((g) => ({ ...g, parametros: editables.filter((p) => g.claves.includes(p.clave)) })),
    { titulo: 'Otras reglas', icono: Settings2, parametros: editables.filter((p) => !agrupadas.has(p.clave)) },
  ].filter((g) => g.parametros.length > 0)

  const campo = (p: Parametro) => {
    const pendiente = valor(p) === ''
    return (
      <div key={p.clave} className="py-4 first:pt-0 last:pb-0">
        <div className="relative sm:[&_input]:max-w-48 sm:[&_select]:max-w-48 [&_label]:block [&_label]:pr-24">
          {pendiente && (
            // Decorativo: la ayuda del campo ya dice «Pendiente de definir» (o la opción elegida es «Pendiente»).
            <span aria-hidden="true" className="absolute top-0 right-0">
              <Chip tono="alerta"><CircleDashed className="size-3.5 shrink-0" />Pendiente</Chip>
            </span>
          )}
          {p.tipo === 'BOOLEANO' ? (
            <Seleccion etiqueta={p.descripcion} value={valor(p)} onChange={(e) => cambiar(p.clave, e.target.value)}>
              <option value="">Pendiente</option>
              <option value="true">Sí</option>
              <option value="false">No</option>
            </Seleccion>
          ) : (
            <Campo etiqueta={p.descripcion} type="number" min={0} inputMode="numeric" value={valor(p)}
              onChange={(e) => cambiar(p.clave, e.target.value)}
              ayuda={`${UNIDAD[p.clave] ?? ''}${pendiente ? ' · Pendiente de definir' : ''}`} />
          )}
        </div>
      </div>
    )
  }

  return (
    <section aria-labelledby="titulo-parametros" className="grid gap-3">
      <div className="grid gap-1">
        <h2 id="titulo-parametros" className="flex items-center gap-2 text-lg font-bold text-tinta">
          <IconoTitulo icono={Settings2} />Reglas del negocio
        </h2>
        <p className="text-sm text-tinta-suave">Lo que quede «Pendiente» no se aplica: los avisos y acciones que lo necesitan quedan en espera.</p>
      </div>
      {grupos.map((g) => (
        <Tarjeta key={g.titulo} className="grid gap-3">
          <h3 className="flex items-center gap-2 font-bold text-tinta">
            <g.icono aria-hidden="true" className="size-4.5 shrink-0 text-secundario-700" />{g.titulo}
          </h3>
          <div className="divide-y divide-borde">{g.parametros.map(campo)}</div>
        </Tarjeta>
      ))}
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      {guardar.isSuccess && Object.keys(cambios).length === 0 && <Aviso tono="exito">Cambios guardados.</Aviso>}
      <Boton className="justify-self-start" icono={Save} disabled={Object.keys(cambios).length === 0 || guardar.isPending}
        onClick={() => guardar.mutate()}>
        {guardar.isPending ? 'Guardando…' : 'Guardar reglas'}
      </Boton>
    </section>
  )
}

const TIPOS = {
  CONFIRMACION: 'Confirmación de la cita', RECORDATORIO: 'Recordatorio', MASCOTA_LISTA: 'Mascota lista para recoger',
  SEGUNDO_AVISO: 'Segundo aviso de recogida', ADELANTAR_CITA: 'Adelantar la cita', RETRASO: 'Retraso en la atención',
}
const ESTADOS: Record<EstadoPlantilla, [string, 'neutro' | 'alerta' | 'exito' | 'error']> = {
  BORRADOR: ['Borrador', 'neutro'], EN_REVISION: ['En revisión en Meta', 'alerta'], VIGENTE: ['Vigente en Meta', 'exito'],
  RECHAZADA: ['Rechazada por Meta', 'error'],
}
const ICONO_ESTADO: Record<EstadoPlantilla, LucideIcon> = {
  BORRADOR: FilePen, EN_REVISION: Hourglass, VIGENTE: CircleCheck, RECHAZADA: CircleX,
}

function Plantillas() {
  const { data, error, refetch } = useQuery({ queryKey: ['plantillas'], queryFn: api.plantillas })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  return (
    <section aria-labelledby="titulo-plantillas" className="grid gap-3">
      <div className="grid gap-1">
        <h2 id="titulo-plantillas" className="flex items-center gap-2 text-lg font-bold text-tinta">
          <IconoTitulo icono={MessageSquareText} />Plantillas de WhatsApp
        </h2>
        <p className="text-sm text-tinta-suave">
          Cada plantilla se registra en Meta con el mismo nombre, idioma y texto. Con la API de Meta solo salen las vigentes.
        </p>
      </div>
      {data.map((p) => <EditorPlantilla key={p.tipo} plantilla={p} />)}
    </section>
  )
}

function EstadoPlantillaChip({ estado }: { estado: EstadoPlantilla }) {
  const Icono = ICONO_ESTADO[estado]
  return (
    <Chip tono={ESTADOS[estado][1]}>
      <Icono aria-hidden="true" className="size-3.5 shrink-0" />{ESTADOS[estado][0]}
    </Chip>
  )
}

function EditorPlantilla({ plantilla: p }: { plantilla: Plantilla }) {
  const consultas = useQueryClient()
  const [datos, setDatos] = useState({ nombreMeta: p.nombreMeta, idioma: p.idioma, texto: p.texto, estadoMeta: p.estadoMeta })
  const cambio = datos.texto !== p.texto || datos.nombreMeta !== p.nombreMeta || datos.idioma !== p.idioma
  const guardar = useMutation({
    mutationFn: () => api.guardarPlantilla(p.tipo, datos),
    onSuccess: (nueva) => {
      setDatos({ nombreMeta: nueva.nombreMeta, idioma: nueva.idioma, texto: nueva.texto, estadoMeta: nueva.estadoMeta })
      void consultas.invalidateQueries({ queryKey: ['plantillas'] })
    },
  })
  return (
    <Tarjeta className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 flex-1 font-bold wrap-break-word text-tinta">{TIPOS[p.tipo]}</h3>
        <EstadoPlantillaChip estado={p.estadoMeta} />
      </div>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Campo etiqueta="Nombre en Meta" value={datos.nombreMeta} onChange={(e) => setDatos({ ...datos, nombreMeta: e.target.value })} />
        <Campo etiqueta="Idioma" value={datos.idioma} onChange={(e) => setDatos({ ...datos, idioma: e.target.value })} ayuda="Por ejemplo es o es_MX" />
      </div>
      <CampoLargo etiqueta="Texto" rows={4} maxLength={1024} value={datos.texto}
        onChange={(e) => setDatos({ ...datos, texto: e.target.value })}
        ayuda={`Variables: ${p.variables.map((v) => `{{${v.posicion}}} ${v.descripcion.toLowerCase()}`).join(' · ')}`} />
      <div className="sm:[&_select]:max-w-xs">
        <Seleccion etiqueta="Estado en Meta" value={datos.estadoMeta} disabled={cambio}
          onChange={(e) => setDatos({ ...datos, estadoMeta: e.target.value as EstadoPlantilla })}
          ayuda={cambio ? 'Al cambiar el texto, el nombre o el idioma vuelve a borrador: regístrala de nuevo en Meta.' : undefined}>
          {Object.entries(ESTADOS).map(([valor, [texto]]) => <option key={valor} value={valor}>{texto}</option>)}
        </Seleccion>
      </div>
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      <div className="border-t border-borde pt-3">
        <Boton variante="secundario" icono={Save} disabled={guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Guardando…' : 'Guardar plantilla'}
        </Boton>
      </div>
    </Tarjeta>
  )
}
