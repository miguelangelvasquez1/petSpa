import type { DiaSemana, Tamano, Temperamento } from '../api/tipos'

/**
 * Tamaños por peso (V11). `alturaCm`: altura típica a la cruz (hombros), para la silueta junto a una persona de 1,70 m.
 * `referencia`: hasta dónde le llega a esa persona. Manda el peso; la altura es solo una guía.
 */
export const TAMANOS: { valor: Tamano; texto: string; peso: string; referencia: string; alturaCm: number }[] = [
  { valor: 'MINI', texto: 'Mini / Toy', peso: 'Menos de 5 kg', referencia: 'Hasta el tobillo o un poco más', alturaCm: 22 },
  { valor: 'PEQUENO', texto: 'Pequeño', peso: '5 a 10 kg', referencia: 'A media pantorrilla', alturaCm: 33 },
  { valor: 'MEDIANO', texto: 'Mediano', peso: '11 a 25 kg', referencia: 'Hasta la rodilla', alturaCm: 48 },
  { valor: 'GRANDE', texto: 'Grande', peso: '26 a 40 kg', referencia: 'Por encima de la rodilla', alturaCm: 62 },
  { valor: 'GIGANTE', texto: 'Gigante', peso: 'Más de 40 kg', referencia: 'Entre el muslo y la cadera', alturaCm: 76 },
]

/** Tamaño que corresponde a un peso en kg. */
export function tamanoPorPeso(kg: number): Tamano {
  if (kg < 5) return 'MINI'
  if (kg <= 10) return 'PEQUENO'
  if (kg <= 25) return 'MEDIANO'
  if (kg <= 40) return 'GRANDE'
  return 'GIGANTE'
}

export const textoTamano = (tamano: Tamano) => TAMANOS.find((t) => t.valor === tamano)!.texto

const formatoPesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
export const pesos = (valor: number) => formatoPesos.format(valor)

/** Fecha de hoy en la zona del negocio, como AAAA-MM-DD. */
export const hoy = (ahora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora)

/** Suma días a una fecha AAAA-MM-DD. */
export const sumarDias = (iso: string, dias: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10)

const formatoFecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
/** Las fechas sin hora se formatean en UTC para que no se corran un día. */
export const fecha = (iso: string) => formatoFecha.format(new Date(`${iso}T00:00:00Z`))

/** Meses cumplidos entre una fecha AAAA-MM-DD y hoy. */
export function mesesDesde(nacimiento: string, fechaHoy = hoy()): number {
  const [a1, m1, d1] = nacimiento.split('-').map(Number)
  const [a2, m2, d2] = fechaHoy.split('-').map(Number)
  return (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0)
}

export function edad(nacimiento: string, fechaHoy = hoy()): string {
  const meses = mesesDesde(nacimiento, fechaHoy)
  if (meses < 1) return 'Menos de 1 mes'
  if (meses < 12) return meses === 1 ? '1 mes' : `${meses} meses`
  const anios = Math.floor(meses / 12)
  return anios === 1 ? '1 año' : `${anios} años`
}

/** Pasa lo que escribió la persona a E.164 (+57…). Si no son 10 dígitos devuelve null. */
export function telefonoE164(texto: string): string | null {
  const digitos = texto.replace(/\D/g, '')
  const local = digitos.length === 12 && digitos.startsWith('57') ? digitos.slice(2) : digitos
  return local.length === 10 ? `+57${local}` : null
}

export const telefonoLegible = (e164: string) => e164.replace(/^\+57(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3')

export const DIAS: { valor: DiaSemana; corto: string; largo: string }[] = [
  { valor: 1, corto: 'Lun', largo: 'Lunes' },
  { valor: 2, corto: 'Mar', largo: 'Martes' },
  { valor: 3, corto: 'Mié', largo: 'Miércoles' },
  { valor: 4, corto: 'Jue', largo: 'Jueves' },
  { valor: 5, corto: 'Vie', largo: 'Viernes' },
  { valor: 6, corto: 'Sáb', largo: 'Sábado' },
  { valor: 7, corto: 'Dom', largo: 'Domingo' },
]

/** "08:00:00" → "08:00". */
export const hora = (texto: string) => texto.slice(0, 5)

const ZONA = 'America/Bogota'
const formatoReloj = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: ZONA })
/** La hora del negocio dentro de unos minutos, como HH:MM y redondeada hacia arriba a 5 min. */
export const horaActualMas = (minutos: number, ahora = Date.now()) =>
  formatoReloj.format(new Date(Math.ceil((ahora + minutos * 60_000) / 300_000) * 300_000))
const formatoHora = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: ZONA })
const formatoDia = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONA })
const formatoDiaCorto = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Hora local del negocio de un instante ISO con desfase: "8:00 a. m.". */
export const horaDe = (iso: string) => formatoHora.format(new Date(iso))
/** "lunes, 18 de enero" para un instante ISO. */
export const diaDe = (iso: string) => formatoDia.format(new Date(iso))
/** "lun, 18 ene" para una fecha AAAA-MM-DD. */
export const diaCorto = (fechaIso: string) => formatoDiaCorto.format(new Date(`${fechaIso}T00:00:00Z`))

export const ESTADOS_CITA: Record<string, string> = {
  CONFIRMADA: 'Confirmada', RECIBIDA: 'Recibida', EN_ATENCION: 'En atención', LISTA_PARA_RECOGER: 'Lista para recoger',
  ENTREGADA: 'Entregada', CANCELADA: 'Cancelada', NO_ASISTIO: 'No asistió',
}

/** 75 → "1 h 15 min". */
export function duracion(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

export const TEMPERAMENTOS: { valor: Temperamento; texto: string; emoji: string; descripcion: string }[] = [
  { valor: 'TRANQUILO', texto: 'Tranquilo / Dócil', emoji: '😌', descripcion: 'Se deja manipular con facilidad y no se estresa.' },
  { valor: 'JUGUETON', texto: 'Juguetón / Activo', emoji: '🐕', descripcion: 'Tiene mucha energía, es curioso y se mueve bastante.' },
  { valor: 'TIMIDO', texto: 'Tímido / Nervioso', emoji: '😰', descripcion: 'Se asusta con ruidos o extraños; requiere paciencia.' },
  { valor: 'REACTIVO', texto: 'Reactivo / Precaución', emoji: '⚠️', descripcion: 'Se estresa fácil y puede gruñir o intentar morder si se siente invadido.' },
]

export const infoTemperamento = (t: Temperamento) => TEMPERAMENTOS.find((x) => x.valor === t)!
