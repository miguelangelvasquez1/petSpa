import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Banknote, CalendarDays, CircleCheckBig, CircleX, Download, Hourglass, Inbox, Scissors, UserX } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Reporte, TotalesReporte } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Encabezado, EstadoVacio, Seleccion, Tabla, Tarjeta } from '../../components/ui'
import { ESTADOS_CITA, hoy, pesos } from '../../lib/formato'

const primeroDelMes = (fecha: string) => `${fecha.slice(0, 7)}-01`

/**
 * HU-11: citas atendidas, canceladas e ingresos por periodo, por estado, sede y trabajador, exportable a CSV.
 * Los ingresos son estimados (valor de la cita al reservar), no pagos registrados.
 */
export function Reportes() {
  const [desde, setDesde] = useState(() => primeroDelMes(hoy()))
  const [hasta, setHasta] = useState(() => hoy())
  const [sede, setSede] = useState('')
  const sedeId = sede ? Number(sede) : undefined
  const sedes = useQuery({ queryKey: ['sedes', 'todas'], queryFn: () => api.sedes(true) })
  const rangoValido = Boolean(desde && hasta && desde <= hasta)
  const reporte = useQuery({
    queryKey: ['reportes', desde, hasta, sedeId ?? null],
    queryFn: () => api.reporteCitas(desde, hasta, sedeId),
    enabled: rangoValido,
  })
  const descargar = useMutation({
    mutationFn: () => api.reporteCsv(desde, hasta, sedeId),
    onSuccess: (archivo) => {
      const enlace = document.createElement('a')
      enlace.href = URL.createObjectURL(archivo)
      enlace.download = `reporte-citas-${desde}-a-${hasta}.csv`
      enlace.click()
      URL.revokeObjectURL(enlace.href)
    },
  })

  return (
    <>
      <Encabezado titulo="Reportes">
        <Boton variante="secundario" icono={Download} disabled={!rangoValido} cargando={descargar.isPending} onClick={() => descargar.mutate()}>
          Descargar CSV
        </Boton>
      </Encabezado>
      <div className="grid gap-4">
        <Tarjeta className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.5fr]">
          <Campo etiqueta="Desde" type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
          <Campo etiqueta="Hasta" type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
          <div className="sm:col-span-2 lg:col-span-1">
            <Seleccion etiqueta="Sede" value={sede} onChange={(e) => setSede(e.target.value)}>
              <option value="">Todas las sedes</option>
              {sedes.data?.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </Seleccion>
          </div>
        </Tarjeta>
        {!rangoValido && <Aviso tono="alerta">La fecha final no puede ser anterior a la inicial.</Aviso>}
        {descargar.isError && <Aviso tono="error">{mensajeDe(descargar.error)}</Aviso>}
        {rangoValido && (reporte.error ? <Aviso tono="error">{mensajeDe(reporte.error)}</Aviso>
          : !reporte.data ? <Cargando /> : <Contenido reporte={reporte.data} />)}
      </div>
    </>
  )
}

/** Fila de indicadores: [etiqueta, valor, ícono, clases del cuadro del ícono, clases de la tarjeta en la rejilla]. */
type Cifra = [string, string, LucideIcon, string, string]

function Contenido({ reporte: r }: { reporte: Reporte }) {
  const t = r.totales
  const conteo = 'lg:col-span-2'
  const dinero = 'col-span-2 lg:col-span-5'
  const cifras: Cifra[] = [
    ['Citas', String(t.citas), CalendarDays, 'bg-primario-50 text-primario-700', `col-span-2 sm:col-span-1 ${conteo}`],
    ['Atendidas', String(t.atendidas), CircleCheckBig, 'bg-exito-100 text-exito-800', conteo],
    ['Canceladas', String(t.canceladas), CircleX, 'bg-fondo text-tinta-suave', conteo],
    ['No asistió', String(t.noAsistio), UserX, 'bg-error-100 text-error-800', conteo],
    ['En curso', String(t.enCurso), Scissors, 'bg-alerta-100 text-alerta-800', `sm:col-span-2 ${conteo}`],
    ['Ingresos estimados', pesos(t.ingresosEstimados), Banknote, 'bg-secundario-100 text-secundario-800', dinero],
    ['Por realizar', pesos(t.ingresosPorRealizar), Hourglass, 'bg-cielo-100 text-cielo-800', dinero],
  ]
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <dl aria-label="Totales del periodo" className="grid grid-cols-2 gap-3 lg:grid-cols-10">
          {cifras.map(([nombre, valor, Icono, tono, celda]) => (
            <Tarjeta key={nombre} className={`grid min-w-0 content-start gap-2 ${celda}`}>
              <dt className="flex items-center gap-2 text-sm font-medium text-tinta-suave">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-control ${tono}`}>
                  <Icono aria-hidden="true" className="size-4" />
                </span>
                {nombre}
              </dt>
              <dd className="font-titulo text-2xl font-bold wrap-break-word text-tinta tabular-nums md:text-3xl">{valor}</dd>
            </Tarjeta>
          ))}
        </dl>
        <p className="text-sm text-tinta-suave">
          Ingresos estimados: valor de las citas entregadas según la tarifa al reservar. Por realizar: citas confirmadas o en atención.
        </p>
      </div>
      <TablaSimple titulo="Por estado" encabezados={['Estado', 'Citas', 'Valor']}
        filas={r.porEstado.map((e) => [ESTADOS_CITA[e.estado], String(e.citas), pesos(e.valor)])} />
      <div className="grid gap-6">
        <TablaGrupos titulo="Por trabajador" grupos={r.porTrabajador} vacio="Ninguna cita del periodo ha empezado a atenderse." />
        <TablaGrupos titulo="Por sede" grupos={r.porSede} vacio="No hay citas en el periodo." />
      </div>
    </div>
  )
}

function TablaGrupos({ titulo, grupos, vacio }: { titulo: string; grupos: { id: number; nombre: string; totales: TotalesReporte }[]; vacio: string }) {
  if (grupos.length === 0) {
    return (
      <section aria-label={titulo} className="grid gap-2">
        <h2 className="font-titulo text-base font-bold text-tinta">{titulo}</h2>
        <EstadoVacio icono={Inbox} titulo={vacio} />
      </section>
    )
  }
  return (
    <TablaSimple titulo={titulo} encabezados={['Nombre', 'Citas', 'Atendidas', 'Canceladas', 'Ingresos estimados']}
      filas={grupos.map((g) => [g.nombre, String(g.totales.citas), String(g.totales.atendidas), String(g.totales.canceladas),
        pesos(g.totales.ingresosEstimados)])} />
  )
}

/** Primera columna como encabezado de fila; las cifras alineadas a la derecha. */
function TablaSimple({ titulo, encabezados, filas }: { titulo: string; encabezados: string[]; filas: string[][] }) {
  return (
    <Tabla titulo={titulo} className="self-start">
      <thead>
        <tr>
          {encabezados.map((e, i) => <th key={e} scope="col" className={i > 0 ? 'text-right whitespace-nowrap' : ''}>{e}</th>)}
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f[0]}>
            {f.map((celda, i) => i === 0
              ? <th key={i} scope="row" className="min-w-32 font-medium">{celda}</th>
              : <td key={i} className="text-right whitespace-nowrap tabular-nums">{celda}</td>)}
          </tr>
        ))}
      </tbody>
    </Tabla>
  )
}
