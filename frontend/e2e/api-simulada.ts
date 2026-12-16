// API simulada para las capturas: responde a /api/v1/** con los datos de ejemplo de e2e/datos/.
import type { Page, Route } from '@playwright/test'
import type { Rol } from '../src/api/tipos'
import * as d from './datos/ejemplo'

/** Respuesta con estado o tipo distinto de JSON 200. Cualquier otro valor se envía como JSON 200. */
class Respuesta {
  estado: number
  cuerpo: unknown
  tipo?: string
  constructor(estado: number, cuerpo?: unknown, tipo?: string) {
    this.estado = estado
    this.cuerpo = cuerpo
    this.tipo = tipo
  }
}
type Manejador = (m: RegExpMatchArray, q: URLSearchParams, cuerpo: unknown) => unknown

const noEncontrado = (detalle: string) => new Respuesta(404, { codigo: 'NO_ENCONTRADO', detail: detalle })

function rutas(rol: Rol): [string, RegExp, Manejador][] {
  const personal = rol !== 'CLIENTE'
  const mascota = (id: number) => d.MASCOTAS.find((m) => m.id === id)
  return [
    ['POST', /^\/auth\/(login|registro)$/, () => d.sesionDe('CLIENTE')],
    ['POST', /^\/auth\/(recuperar|restablecer)$/, () => new Respuesta(204)],

    ['GET', /^\/clientes\/yo$/, () => d.PERFIL],
    ['PUT', /^\/clientes\/yo$/, (_m, _q, c) => ({ ...d.PERFIL, ...(c as object) })],
    ['GET', /^\/clientes$/, (_m, q) => {
      const texto = (q.get('q') ?? '').toLowerCase()
      const content = d.CLIENTES.filter((c) => c.nombre.toLowerCase().includes(texto) || c.telefono.includes(texto))
      return { content, page: Number(q.get('page') ?? 0), size: 20, totalElements: content.length }
    }],
    ['GET', /^\/clientes\/(\d+)$/, (m) => d.CLIENTES.find((c) => c.id === Number(m[1])) ?? noEncontrado('El cliente no existe.')],

    ['GET', /^\/mascotas$/, (_m, q) => {
      const clienteId = Number(q.get('clienteId') ?? 1)
      return d.MASCOTAS.filter((m) => m.clienteId === clienteId).map((m) => d.mascotaPara(m, rol))
    }],
    ['GET', /^\/mascotas\/(\d+)$/, (m) => {
      const encontrada = mascota(Number(m[1]))
      return encontrada ? d.mascotaPara(encontrada, rol) : noEncontrado('La mascota no existe.')
    }],
    ['GET', /^\/mascotas\/\d+\/foto$/, () => new Respuesta(200, d.IMAGEN_SVG, 'image/svg+xml')],
    ['GET', /^\/mascotas\/(\d+)\/historial$/, (m) => personal ? d.HISTORIAL(Number(m[1])) : new Respuesta(403, { codigo: 'PROHIBIDO', detail: 'Solo para el personal.' })],

    ['GET', /^\/servicios$/, (_m, q) => q.get('incluirInactivos') ? d.SERVICIOS : d.SERVICIOS.filter((s) => s.activo)],
    ['GET', /^\/sedes$/, (_m, q) => q.get('incluirInactivas') ? d.SEDES : d.SEDES.filter((s) => s.activa)],
    ['GET', /^\/groomers$/, () => rol === 'ADMIN' ? d.TRABAJADORES : d.TRABAJADORES.map(({ id, nombre, activo }) => ({ id, nombre, activo }))],
    ['GET', /^\/asignaciones$/, () => d.ASIGNACIONES],
    ['GET', /^\/ausencias$/, () => d.AUSENCIAS],
    ['GET', /^\/citas\/sin-cupo$/, () => []],

    ['GET', /^\/disponibilidad$/, (_m, q) => {
      const fecha = q.get('fecha')
      return { duracionMin: 75, valorTotal: 60000, dias: fecha ? null : d.DIAS_CON_CUPO, franjas: fecha ? d.franjasDe(fecha) : null }
    }],
    ['GET', /^\/citas\/(\d+)\/disponibilidad$/, (_m, q) => {
      const fecha = q.get('fecha')
      return { duracionMin: 90, valorTotal: 60000, dias: fecha ? null : d.DIAS_CON_CUPO, franjas: fecha ? d.franjasDe(fecha) : null }
    }],
    ['GET', /^\/citas$/, () => d.CITAS],
    ['GET', /^\/citas\/buscar$/, (_m, q) => {
      const texto = (q.get('q') ?? '').toLowerCase()
      return d.AGENDA.filter((c) => [c.codigo, c.mascota.nombre, c.cliente.nombre, c.cliente.telefono].some((v) => v.toLowerCase().includes(texto)))
    }],
    ['GET', /^\/citas\/pendientes-recoger$/, () => d.PENDIENTES_RECOGER],
    ['GET', /^\/citas\/(\d+)$/, (m) => {
      const id = Number(m[1])
      const c = d.CITAS.find((x) => x.id === id) ?? d.AGENDA.find((x) => x.id === id)
      if (!c) return noEncontrado('La cita no existe.')
      if (!('cliente' in c)) return c
      // Una cita de la agenda se devuelve sin los datos del personal.
      const { cliente: _c, groomer: _g, horaLlegada: _l, horaLista: _hl, horaEntrega: _he, motivoCancelacion: _mc,
        llegadaTarde: _t, avisosFallidos: _a, mascota: mm, ...resto } = c
      return { ...resto, mascota: { id: mm.id, nombre: mm.nombre } }
    }],
    ['GET', /^\/citas\/(\d+)\/ficha$/, (m) => d.AGENDA.find((c) => c.id === Number(m[1])) ?? noEncontrado('La cita no existe.')],
    ['GET', /^\/citas\/(\d+)\/notificaciones$/, () => d.AVISOS_CITA],
    ['GET', /^\/citas\/(\d+)\/clientes-a-avisar$/, () => d.CANDIDATOS_AVISO],
    ['GET', /^\/condiciones$/, () => d.CONDICIONES],
    ['GET', /^\/agenda$/, (_m, q) => {
      const sedeId = q.get('sedeId')
      // Sin sede: el GROOMER ve la sede donde trabaja hoy; el ADMIN, todas.
      return d.agendaDe(q.get('fecha') ?? d.HOY, sedeId ? Number(sedeId) : rol === 'GROOMER' ? 1 : null)
    }],

    ['GET', /^\/parametros$/, () => d.PARAMETROS],
    ['GET', /^\/plantillas$/, () => d.PLANTILLAS],
    ['GET', /^\/notificaciones\/canal$/, () => d.ESTADO_CANAL],
    ['GET', /^\/reportes\/citas$/, (_m, q) => {
      const sedeId = q.get('sedeId')
      return d.reporteDe(q.get('desde') ?? d.HOY, q.get('hasta') ?? d.HOY, sedeId ? Number(sedeId) : null)
    }],
  ]
}

/**
 * Intercepta la API. Devuelve la lista de peticiones que no estaban previstas, para que la prueba falle
 * (después de tomar la captura) si una pantalla pidió algo que la simulación no conoce.
 */
export async function simularApi(page: Page, rol: Rol | null): Promise<string[]> {
  const imprevistas: string[] = []
  const tabla = rutas(rol ?? 'CLIENTE')
  await page.route('**/api/v1/**', async (route: Route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    const ruta = url.pathname.replace(/^.*\/api\/v1/, '')
    const metodo = peticion.method()
    let cuerpo: unknown = null
    try { cuerpo = peticion.postDataJSON() } catch { cuerpo = null }

    for (const [m, patron, manejar] of tabla) {
      const coincide = metodo === m ? ruta.match(patron) : null
      if (!coincide) continue
      const salida = manejar(coincide, url.searchParams, cuerpo)
      const r = salida instanceof Respuesta ? salida : new Respuesta(200, salida)
      const estado = r.estado
      if (r.tipo) return route.fulfill({ status: estado, contentType: r.tipo, body: String(r.cuerpo) })
      if (estado === 204) return route.fulfill({ status: 204 })
      return route.fulfill({ status: estado, contentType: 'application/json', body: JSON.stringify(r.cuerpo) })
    }
    imprevistas.push(`${metodo} ${ruta}${url.search}`)
    return route.fulfill({
      status: 501, contentType: 'application/json',
      body: JSON.stringify({ codigo: 'SIN_SIMULAR', detail: `La simulación no tiene ${metodo} ${ruta}` }),
    })
  })
  return imprevistas
}
