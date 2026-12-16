/**
 * Capturas automáticas de todas las pantallas (V-01 del plan visual).
 *
 * Uso (desde frontend/):
 *   CAPTURAS=antes npm run capturas     → frontend/capturas/antes/
 *   npm run capturas                    → frontend/capturas/despues/ (valor por defecto)
 *   npm run capturas -- -g "ADMIN"      → solo las pruebas cuyo nombre contiene «ADMIN» (filtra por rol o pantalla)
 * En PowerShell: $env:CAPTURAS='antes'; npm run capturas
 *
 * - No necesita el backend: la API se simula con page.route y los datos de e2e/datos/ejemplo.ts.
 * - La sesión de cada rol se escribe en sessionStorage antes de cargar la página.
 * - La hora está fija (martes 15/12/2026, 9:30 a. m., America/Bogota) para que las capturas se puedan comparar.
 * - Cada captura es una prueba independiente: si una pantalla falla, las demás siguen.
 * - Archivo: capturas/<carpeta>/<rol>-<pantalla>-<ancho>.png, página completa a 360 px y 1280 px de ancho
 *   (la ventana se agranda al alto de la página para que el menú inferior fijo no tape el contenido).
 * - Se instala Chromium una sola vez con: npx playwright install chromium
 */
import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'
import type { Rol } from '../src/api/tipos'
import { simularApi } from './api-simulada'
import { AHORA, sesionDe } from './datos/ejemplo'

const CARPETA = path.join(import.meta.dirname, '..', 'capturas', process.env.CAPTURAS || 'despues')
const ANCHOS = [360, 1280] as const

type Pasos = (page: Page) => Promise<void>
// `sinEspera`: no espera a que desaparezca «Cargando…». `conFallo`: muestra `FalloCarga` a propósito (no es un fallo de carga).
interface Pantalla { nombre: string; ruta: string; pasos?: Pasos; sinEspera?: boolean; conFallo?: boolean }

const PUBLICAS: Pantalla[] = [
  { nombre: 'ingresar', ruta: '/ingresar' },
  { nombre: 'registro', ruta: '/registro' },
  { nombre: 'recuperar', ruta: '/recuperar' },
  { nombre: 'restablecer', ruta: '/restablecer?token=token-de-ejemplo' },
  { nombre: 'politica-de-datos', ruta: '/politica-de-datos' },
  // Página de muestra (solo en desarrollo). Muestra Cargando y FalloCarga a propósito.
  { nombre: 'muestra', ruta: '/muestra', sinEspera: true, conFallo: true },
]

/** Rutas de cualquier rol con sesión. */
const COMUNES: Pantalla[] = [
  { nombre: 'mascota-nueva', ruta: '/mascotas/nueva' },
  { nombre: 'mascota-ficha', ruta: '/mascotas/11' },
  { nombre: 'mascota-editar', ruta: '/mascotas/11/editar' },
  { nombre: 'cita-detalle', ruta: '/citas/101' },
  { nombre: 'cita-reprogramar', ruta: '/citas/101/reprogramar' },
]

const continuar = (page: Page) => page.getByRole('button', { name: 'Continuar' }).click()
const grupo = (page: Page, texto: string) => page.locator('fieldset', { has: page.locator('legend', { hasText: texto }) })

// Asistente de agendar: cada paso es una captura y repite los clics de los anteriores.
const AGENDAR: Pasos[] = [
  async () => {},
  async (page) => {
    await page.getByRole('button', { name: /Luna/ }).click()
  },
  async (page) => {
    await AGENDAR[1](page)
    await page.getByLabel('Baño completo').check()
    await page.getByLabel('Corte de uñas').check()
    await continuar(page)
    await page.getByRole('button', { name: /Sede Chapinero/ }).click()
    await grupo(page, 'Días con cupo').getByRole('button').nth(1).click()
    await grupo(page, 'Hora de llegada').getByRole('button').nth(2).click()
  },
  async (page) => {
    await AGENDAR[2](page)
    await continuar(page)
    await page.getByRole('textbox').fill('Corte corto en las patas y moña rosada, por favor.')
  },
  async (page) => {
    await AGENDAR[3](page)
    await continuar(page)
  },
]
const NOMBRES_AGENDAR = ['paso1-mascota', 'paso2-servicios', 'paso3-sede-dia-hora', 'paso4-indicaciones', 'paso5-confirmar']

const CLIENTE: Pantalla[] = [
  { nombre: 'inicio', ruta: '/inicio' },
  { nombre: 'mis-mascotas', ruta: '/mascotas' },
  { nombre: 'mi-perfil', ruta: '/perfil' },
  { nombre: 'mis-citas', ruta: '/citas' },
  ...AGENDAR.map((pasos, i) => ({ nombre: `agendar-${NOMBRES_AGENDAR[i]}`, ruta: '/agendar', pasos })),
  { nombre: 'cita-detalle-entregada', ruta: '/citas/103' },
  ...COMUNES,
]

const PERSONAL: Pantalla[] = [
  { nombre: 'agenda', ruta: '/agenda' },
  {
    nombre: 'agenda-busqueda', ruta: '/agenda',
    pasos: async (page) => { await page.getByLabel('Buscar cita').fill('Luna') },
  },
  { nombre: 'ficha-recepcion-recibida', ruta: '/agenda/citas/202' },
  { nombre: 'ficha-recepcion-confirmada', ruta: '/agenda/citas/205' },
  { nombre: 'ficha-recepcion-cancelada', ruta: '/agenda/citas/204' },
  { nombre: 'clientes', ruta: '/clientes' },
  { nombre: 'cliente-nuevo', ruta: '/clientes/nuevo' },
  { nombre: 'cliente-ficha', ruta: '/clientes/1' },
  { nombre: 'cliente-editar', ruta: '/clientes/1/editar' },
  { nombre: 'cliente-agendar', ruta: '/clientes/1/agendar' },
  ...COMUNES,
  { nombre: 'mascota-ficha-con-alertas', ruta: '/mascotas/14' },
]

const ADMIN: Pantalla[] = [
  { nombre: 'servicios', ruta: '/admin/servicios' },
  { nombre: 'servicio-editar', ruta: '/admin/servicios/1' },
  { nombre: 'servicio-nuevo', ruta: '/admin/servicios/nuevo' },
  { nombre: 'sedes', ruta: '/admin/sedes' },
  {
    nombre: 'sedes-editar-dia', ruta: '/admin/sedes',
    pasos: async (page) => { await page.getByRole('button', { name: 'Editar sábado' }).click() },
  },
  { nombre: 'sede-editar', ruta: '/admin/sedes/1' },
  { nombre: 'sede-nueva', ruta: '/admin/sedes/nueva' },
  { nombre: 'configuracion', ruta: '/admin/configuracion' },
  { nombre: 'reportes', ruta: '/admin/reportes' },
  ...PERSONAL,
]

const GRUPOS: [Rol | null, Pantalla[]][] = [
  [null, PUBLICAS],
  ['CLIENTE', CLIENTE],
  ['GROOMER', PERSONAL],
  ['ADMIN', ADMIN],
]

async function esperarContenido(page: Page) {
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('Cargando…')).toHaveCount(0, { timeout: 15_000 })
  // Esqueletos de imágenes que aún cargan.
  await expect(page.locator('.animate-pulse')).toHaveCount(0, { timeout: 10_000 }).catch(() => {})
  await page.evaluate(() => document.fonts.ready)
}

for (const [rol, pantallas] of GRUPOS) {
  const prefijo = rol ?? 'PUBLICO'
  test.describe(prefijo, () => {
    for (const pantalla of pantallas) {
      for (const ancho of ANCHOS) {
        const archivo = `${prefijo.toLowerCase()}-${pantalla.nombre}-${ancho}.png`
        test(`${prefijo} ${pantalla.nombre} ${ancho}px`, async ({ page }) => {
          await page.setViewportSize({ width: ancho, height: ancho < 600 ? 800 : 900 })
          await page.clock.setFixedTime(new Date(AHORA))
          const imprevistas = await simularApi(page, rol)
          if (rol) {
            const sesion = JSON.stringify(sesionDe(rol))
            await page.addInitScript((valor) => sessionStorage.setItem('petspa.sesion', valor), sesion)
          }
          await page.goto(pantalla.ruta)
          if (pantalla.sinEspera) await page.waitForLoadState('networkidle')
          else await esperarContenido(page)
          if (pantalla.pasos) {
            await pantalla.pasos(page)
            await esperarContenido(page)
          }
          // Se agranda la ventana al alto de la página para que las barras fijas (menú inferior) queden al final
          // y no tapen el contenido, como pasaría con fullPage.
          const alto = await page.evaluate(() => document.documentElement.scrollHeight)
          await page.setViewportSize({ width: ancho, height: Math.max(alto, ancho < 600 ? 800 : 900) })
          await page.screenshot({ path: path.join(CARPETA, archivo), fullPage: true, animations: 'disabled' })

          expect(imprevistas, 'peticiones que la API simulada no conoce').toEqual([])
          // FalloCarga: un <p role="alert"> seguido del botón «Reintentar» (otros «Reintentar», como el de un aviso, no cuentan).
          if (!pantalla.conFallo) await expect(page.locator('p[role="alert"] + button', { hasText: 'Reintentar' }), 'la pantalla mostró un fallo de carga')
            .toHaveCount(0)
          const rutaFinal = new URL(page.url()).pathname
          expect(rutaFinal, 'la ruta redirigió a otra pantalla').toBe(pantalla.ruta.split('?')[0])
        })
      }
    }
  })
}
