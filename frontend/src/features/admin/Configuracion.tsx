import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { EstadoPlantilla, Parametro, Plantilla } from '../../api/tipos'
import { Aviso, Boton, Campo, CampoLargo, Cargando, Chip, Encabezado, FalloCarga, Seleccion, Tarjeta } from '../../components/ui'

/** HU-15: conexión de WhatsApp, plazos de puntualidad (parámetros) y plantillas de mensaje. */
export function Configuracion() {
  return (
    <>
      <Encabezado titulo="Configuración" />
      <div className="grid gap-6">
        <Canal />
        <Parametros />
        <Plantillas />
      </div>
    </>
  )
}

const CONEXION = { CONECTADO: ['Conectado', 'exito'], NO_CONFIGURADO: ['Sin configurar', 'alerta'], ERROR: ['Error', 'error'] } as const
const CANALES = { CLOUD_API: 'WhatsApp Cloud API (Meta)', MANUAL: 'Envío manual con enlace', LOG: 'Modo de prueba (sin envío)' }

function Canal() {
  const { data, error, refetch, isFetching } = useQuery({ queryKey: ['canal'], queryFn: api.estadoCanal })
  return (
    <section aria-labelledby="titulo-canal">
      <Tarjeta className="grid gap-2">
        <h2 id="titulo-canal" className="font-semibold">WhatsApp</h2>
        {error ? <Aviso tono="error">{mensajeDe(error)}</Aviso>
          : !data ? <Cargando />
            : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex-1">{CANALES[data.canal]}</span>
                  <Chip tono={CONEXION[data.conexion][1]}>{CONEXION[data.conexion][0]}</Chip>
                </div>
                <p className="text-sm text-slate-600">{data.detalle}</p>
              </>
            )}
        <p className="text-sm text-slate-600">
          Las credenciales se guardan como variables de entorno del servidor (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID), no en esta pantalla.
        </p>
        <Boton variante="secundario" className="justify-self-start" disabled={isFetching} onClick={() => refetch()}>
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
  return (
    <section aria-labelledby="titulo-parametros">
      <Tarjeta className="grid gap-4">
        <div>
          <h2 id="titulo-parametros" className="font-semibold">Reglas del negocio</h2>
          <p className="text-sm text-slate-600">Lo que quede «Pendiente» no se aplica: los avisos y acciones que lo necesitan quedan en espera.</p>
        </div>
        {data.filter((p) => p.editable).map((p) => (
          <div key={p.clave} className="grid gap-1">
            {p.tipo === 'BOOLEANO' ? (
              <Seleccion etiqueta={p.descripcion} value={valor(p)} onChange={(e) => cambiar(p.clave, e.target.value)}>
                <option value="">Pendiente</option>
                <option value="true">Sí</option>
                <option value="false">No</option>
              </Seleccion>
            ) : (
              <Campo etiqueta={p.descripcion} type="number" min={0} inputMode="numeric" value={valor(p)}
                onChange={(e) => cambiar(p.clave, e.target.value)}
                ayuda={`${UNIDAD[p.clave] ?? ''}${valor(p) === '' ? ' · Pendiente de definir' : ''}`} />
            )}
          </div>
        ))}
        {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
        {guardar.isSuccess && Object.keys(cambios).length === 0 && <Aviso tono="exito">Cambios guardados.</Aviso>}
        <Boton className="justify-self-start" disabled={Object.keys(cambios).length === 0 || guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Guardando…' : 'Guardar reglas'}
        </Boton>
      </Tarjeta>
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

function Plantillas() {
  const { data, error, refetch } = useQuery({ queryKey: ['plantillas'], queryFn: api.plantillas })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  return (
    <section aria-labelledby="titulo-plantillas" className="grid gap-3">
      <div>
        <h2 id="titulo-plantillas" className="text-lg font-semibold">Plantillas de WhatsApp</h2>
        <p className="text-sm text-slate-600">
          Cada plantilla se registra en Meta con el mismo nombre, idioma y texto. Con la API de Meta solo salen las vigentes.
        </p>
      </div>
      {data.map((p) => <EditorPlantilla key={p.tipo} plantilla={p} />)}
    </section>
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
        <h3 className="flex-1 font-semibold">{TIPOS[p.tipo]}</h3>
        <Chip tono={ESTADOS[p.estadoMeta][1]}>{ESTADOS[p.estadoMeta][0]}</Chip>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Nombre en Meta" value={datos.nombreMeta} onChange={(e) => setDatos({ ...datos, nombreMeta: e.target.value })} />
        <Campo etiqueta="Idioma" value={datos.idioma} onChange={(e) => setDatos({ ...datos, idioma: e.target.value })} ayuda="Por ejemplo es o es_MX" />
      </div>
      <CampoLargo etiqueta="Texto" rows={4} maxLength={1024} value={datos.texto}
        onChange={(e) => setDatos({ ...datos, texto: e.target.value })}
        ayuda={`Variables: ${p.variables.map((v) => `{{${v.posicion}}} ${v.descripcion.toLowerCase()}`).join(' · ')}`} />
      <Seleccion etiqueta="Estado en Meta" value={datos.estadoMeta} disabled={cambio}
        onChange={(e) => setDatos({ ...datos, estadoMeta: e.target.value as EstadoPlantilla })}
        ayuda={cambio ? 'Al cambiar el texto, el nombre o el idioma vuelve a borrador: regístrala de nuevo en Meta.' : undefined}>
        {Object.entries(ESTADOS).map(([valor, [texto]]) => <option key={valor} value={valor}>{texto}</option>)}
      </Seleccion>
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      <Boton variante="secundario" className="justify-self-start" disabled={guardar.isPending} onClick={() => guardar.mutate()}>
        {guardar.isPending ? 'Guardando…' : 'Guardar plantilla'}
      </Boton>
    </Tarjeta>
  )
}
