import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Reporte, TotalesReporte } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Encabezado, Seleccion, Tarjeta } from '../../components/ui'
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
        <Boton variante="secundario" disabled={!rangoValido || descargar.isPending} onClick={() => descargar.mutate()}>
          Descargar CSV
        </Boton>
      </Encabezado>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Campo etiqueta="Desde" type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
        <Campo etiqueta="Hasta" type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
        <Seleccion etiqueta="Sede" value={sede} onChange={(e) => setSede(e.target.value)}>
          <option value="">Todas las sedes</option>
          {sedes.data?.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
        </Seleccion>
      </div>
      {!rangoValido && <Aviso tono="alerta">La fecha final no puede ser anterior a la inicial.</Aviso>}
      {descargar.isError && <Aviso tono="error">{mensajeDe(descargar.error)}</Aviso>}
      {rangoValido && (reporte.error ? <Aviso tono="error">{mensajeDe(reporte.error)}</Aviso>
        : !reporte.data ? <Cargando /> : <Contenido reporte={reporte.data} />)}
    </>
  )
}

function Contenido({ reporte: r }: { reporte: Reporte }) {
  const t = r.totales
  const cifras: [string, string][] = [
    ['Citas', String(t.citas)], ['Atendidas', String(t.atendidas)], ['Canceladas', String(t.canceladas)],
    ['No asistió', String(t.noAsistio)], ['En curso', String(t.enCurso)],
    ['Ingresos estimados', pesos(t.ingresosEstimados)], ['Por realizar', pesos(t.ingresosPorRealizar)],
  ]
  return (
    <div className="grid gap-4">
      <dl aria-label="Totales del periodo" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cifras.map(([nombre, valor]) => (
          <Tarjeta key={nombre} className="grid gap-1">
            <dt className="text-sm text-slate-600">{nombre}</dt>
            <dd className="text-xl font-semibold tabular-nums">{valor}</dd>
          </Tarjeta>
        ))}
      </dl>
      <p className="text-sm text-slate-600">
        Ingresos estimados: valor de las citas entregadas según la tarifa al reservar. Por realizar: citas confirmadas o en atención.
      </p>
      <Tabla titulo="Por estado" encabezados={['Estado', 'Citas', 'Valor']}
        filas={r.porEstado.map((e) => [ESTADOS_CITA[e.estado], String(e.citas), pesos(e.valor)])} />
      <TablaGrupos titulo="Por trabajador" grupos={r.porTrabajador} vacio="Ninguna cita del periodo ha empezado a atenderse." />
      <TablaGrupos titulo="Por sede" grupos={r.porSede} vacio="No hay citas en el periodo." />
    </div>
  )
}

function TablaGrupos({ titulo, grupos, vacio }: { titulo: string; grupos: { id: number; nombre: string; totales: TotalesReporte }[]; vacio: string }) {
  if (grupos.length === 0) return <Tarjeta className="grid gap-1"><h2 className="font-semibold">{titulo}</h2><p className="text-sm text-slate-600">{vacio}</p></Tarjeta>
  return (
    <Tabla titulo={titulo} encabezados={['Nombre', 'Citas', 'Atendidas', 'Canceladas', 'Ingresos estimados']}
      filas={grupos.map((g) => [g.nombre, String(g.totales.citas), String(g.totales.atendidas), String(g.totales.canceladas),
        pesos(g.totales.ingresosEstimados)])} />
  )
}

function Tabla({ titulo, encabezados, filas }: { titulo: string; encabezados: string[]; filas: string[][] }) {
  return (
    <Tarjeta className="grid gap-2 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left text-base font-semibold">{titulo}</caption>
        <thead>
          <tr className="border-b border-slate-200">
            {encabezados.map((e, i) => <th key={e} scope="col" className={`py-2 pr-3 font-medium ${i > 0 ? 'text-right' : ''}`}>{e}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f[0]} className="border-b border-slate-100 last:border-0">
              {f.map((celda, i) => i === 0
                ? <th key={i} scope="row" className="py-2 pr-3 font-normal">{celda}</th>
                : <td key={i} className="py-2 pr-3 text-right tabular-nums">{celda}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Tarjeta>
  )
}
