import type { DiaSemana, Tamano } from '../api/tipos'

export const TAMANOS: { valor: Tamano; texto: string }[] = [
  { valor: 'PEQUENO', texto: 'Pequeño' },
  { valor: 'MEDIANO', texto: 'Mediano' },
  { valor: 'GRANDE', texto: 'Grande' },
]

export const textoTamano = (tamano: Tamano) => TAMANOS.find((t) => t.valor === tamano)!.texto

const formatoPesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
export const pesos = (valor: number) => formatoPesos.format(valor)

/** Fecha de hoy en la zona del negocio, como AAAA-MM-DD. */
export const hoy = (ahora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora)

const formatoFecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
/** Las fechas sin hora se formatean en UTC para que no se corran un día. */
export const fecha = (iso: string) => formatoFecha.format(new Date(`${iso}T00:00:00Z`))

export function edad(nacimiento: string, fechaHoy = hoy()): string {
  const [a1, m1, d1] = nacimiento.split('-').map(Number)
  const [a2, m2, d2] = fechaHoy.split('-').map(Number)
  const meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0)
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
