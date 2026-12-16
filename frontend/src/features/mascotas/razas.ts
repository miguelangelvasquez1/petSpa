import type { Tamano } from '../../api/tipos'
import { TAMANOS, mesesDesde, tamanoPorPeso, textoTamano } from '../../lib/formato'

/*
 * Razas para el desplegable del registro de mascotas, con el peso típico de un adulto (kg). Es una referencia general
 * de las razas, no un valor del negocio: cada perro es distinto y al recibirlo manda su peso real.
 */
export const CRIOLLO = 'Criollo'
export const OTRA_RAZA = '__otra__'

export const RAZAS: { nombre: string; kg: [number, number] }[] = [
  { nombre: 'Akita', kg: [32, 59] },
  { nombre: 'Alaskan malamute', kg: [34, 45] },
  { nombre: 'American bully', kg: [20, 40] },
  { nombre: 'Basset hound', kg: [20, 29] },
  { nombre: 'Beagle', kg: [9, 11] },
  { nombre: 'Bichón frisé', kg: [3, 5.5] },
  { nombre: 'Bichón maltés', kg: [2, 4] },
  { nombre: 'Border collie', kg: [12, 20] },
  { nombre: 'Boston terrier', kg: [5, 11] },
  { nombre: 'Bóxer', kg: [25, 32] },
  { nombre: 'Boyero de Berna', kg: [35, 55] },
  { nombre: 'Bull terrier', kg: [22, 32] },
  { nombre: 'Bulldog americano', kg: [27, 54] },
  { nombre: 'Bulldog francés', kg: [8, 14] },
  { nombre: 'Bulldog inglés', kg: [18, 25] },
  { nombre: 'Cane corso', kg: [40, 50] },
  { nombre: 'Cavalier King Charles spaniel', kg: [5, 8] },
  { nombre: 'Chihuahua', kg: [1.5, 3] },
  { nombre: 'Chow chow', kg: [20, 32] },
  { nombre: 'Cocker spaniel', kg: [10, 15] },
  { nombre: 'Corgi galés', kg: [10, 14] },
  { nombre: 'Dachshund (perro salchicha)', kg: [7, 12] },
  { nombre: 'Dachshund miniatura', kg: [4, 5] },
  { nombre: 'Dálmata', kg: [22, 32] },
  { nombre: 'Doberman', kg: [32, 45] },
  { nombre: 'Dogo argentino', kg: [35, 45] },
  { nombre: 'Galgo', kg: [25, 35] },
  { nombre: 'Golden retriever', kg: [25, 34] },
  { nombre: 'Gran danés', kg: [45, 90] },
  { nombre: 'Husky siberiano', kg: [16, 27] },
  { nombre: 'Jack Russell terrier', kg: [5, 8] },
  { nombre: 'Labrador retriever', kg: [25, 36] },
  { nombre: 'Lhasa apso', kg: [5, 8] },
  { nombre: 'Mastín napolitano', kg: [50, 70] },
  { nombre: 'Pastor alemán', kg: [22, 40] },
  { nombre: 'Pastor australiano', kg: [16, 32] },
  { nombre: 'Pastor belga malinois', kg: [20, 30] },
  { nombre: 'Pequinés', kg: [3, 6] },
  { nombre: 'Pinscher miniatura', kg: [4, 6] },
  { nombre: 'Pitbull', kg: [14, 30] },
  { nombre: 'Pomerania', kg: [1.5, 3.5] },
  { nombre: 'Poodle estándar', kg: [18, 32] },
  { nombre: 'Poodle miniatura', kg: [5, 9] },
  { nombre: 'Poodle toy (French poodle)', kg: [2, 4] },
  { nombre: 'Pug (carlino)', kg: [6, 9] },
  { nombre: 'Rottweiler', kg: [35, 60] },
  { nombre: 'Samoyedo', kg: [16, 30] },
  { nombre: 'San Bernardo', kg: [55, 90] },
  { nombre: 'Schnauzer estándar', kg: [14, 20] },
  { nombre: 'Schnauzer gigante', kg: [30, 47] },
  { nombre: 'Schnauzer miniatura', kg: [5, 8] },
  { nombre: 'Setter irlandés', kg: [25, 32] },
  { nombre: 'Shar pei', kg: [18, 29] },
  { nombre: 'Shiba inu', kg: [7, 11] },
  { nombre: 'Shih tzu', kg: [4, 7.5] },
  { nombre: 'Terranova', kg: [45, 70] },
  { nombre: 'Weimaraner', kg: [25, 40] },
  { nombre: 'West Highland white terrier', kg: [6, 10] },
  { nombre: 'Yorkshire terrier', kg: [2, 3.5] },
]

const ORDEN = TAMANOS.map((t) => t.valor)

/** Nombre de la lista que coincide con lo escrito (sin distinguir mayúsculas ni tildes), o undefined. */
export function razaDeLista(texto: string) {
  const normal = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()
  const buscado = normal(texto)
  if (buscado === normal(CRIOLLO)) return CRIOLLO
  return RAZAS.find((r) => normal(r.nombre) === buscado)?.nombre
}

export interface Recomendacion {
  /** Tamaños que suele tener un adulto de la raza (uno o dos, a veces más). */
  adulto: Tamano[]
  /** Peso típico de un adulto, para mostrarlo. */
  kg: [number, number]
  /** Meses de edad, si se conoce la fecha de nacimiento. */
  meses?: number
  /** Aún no tiene su tamaño de adulto: se elige por su peso actual. */
  creciendo: boolean
}

/**
 * Tamaño recomendado según la raza y la edad. Sin raza conocida (criollo u otra) no hay recomendación.
 * Un perro deja de crecer hacia los 12 meses; las razas grandes, hacia los 18, y las gigantes, hacia los 24.
 */
export function recomendarTamano(raza: string, nacimiento?: string | null): Recomendacion | undefined {
  const datos = RAZAS.find((r) => r.nombre === raza)
  if (!datos) return undefined
  const [min, max] = datos.kg
  const desde = ORDEN.indexOf(tamanoPorPeso(min))
  const hasta = ORDEN.indexOf(tamanoPorPeso(max))
  const meses = nacimiento ? mesesDesde(nacimiento) : undefined
  const adultoA = max > 40 ? 24 : max > 25 ? 18 : 12
  return { adulto: ORDEN.slice(desde, hasta + 1), kg: datos.kg, meses, creciendo: meses !== undefined && meses < adultoA }
}

/** «mediano», «mediano o grande», «mediano, grande o gigante». */
export function listaTamanos(tamanos: Tamano[]) {
  const textos = tamanos.map((t) => textoTamano(t).toLowerCase())
  return textos.length < 2 ? textos.join('') : `${textos.slice(0, -1).join(', ')} o ${textos.at(-1)}`
}
