import { Ban, ChevronRight, PawPrint, ShieldAlert, Syringe } from 'lucide-react'
import type { Mascota } from '../../api/tipos'
import { Chip, TarjetaEnlace } from '../../components/ui'
import { edad, hoy, textoTamano } from '../../lib/formato'
import { ImagenMascota } from './ImagenMascota'

/** Foto redonda con marco; sin foto, una huella sobre celeste (decorativa: el nombre siempre va al lado). */
export function Avatar({ mascota, className = 'size-14' }:
  { mascota: Pick<Mascota, 'id' | 'nombre' | 'tieneFoto'>; className?: string }) {
  const estilo = `${className} shrink-0 rounded-full object-cover ring-2 ring-superficie shadow-suave`
  return mascota.tieneFoto
    ? <ImagenMascota id={mascota.id} tipo="foto" alt={`Foto de ${mascota.nombre}`} className={estilo} />
    : (
      <div aria-hidden="true" className={`${estilo} grid place-items-center bg-cielo-100 text-cielo-700`}>
        <PawPrint className="size-1/2" />
      </div>
    )
}

const icono = 'size-3.5 shrink-0'

export function DatosBasicos({ mascota: m }: { mascota: Mascota }) {
  const vencida = (fecha: string | null) => fecha !== null && fecha < hoy()
  return (
    <>
      <p className="text-sm text-tinta-suave">
        {textoTamano(m.tamano)}{m.fechaNacimiento && ` · ${edad(m.fechaNacimiento)}`}
      </p>
      <div className="flex flex-wrap gap-1 empty:hidden">
        {m.noAdmitir && <Chip tono="error"><Ban aria-hidden="true" className={icono} />No admitir</Chip>}
        {m.agresiva && <Chip tono="error"><ShieldAlert aria-hidden="true" className={icono} />Agresiva</Chip>}
        {vencida(m.vacunacionVence) && <Chip tono="alerta"><Syringe aria-hidden="true" className={icono} />Vacuna vencida</Chip>}
        {vencida(m.desparasitacionVence) && <Chip tono="alerta"><Syringe aria-hidden="true" className={icono} />Desparasitación vencida</Chip>}
      </div>
    </>
  )
}

export function ListaMascotas({ mascotas }: { mascotas: Mascota[] }) {
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {mascotas.map((m) => (
        <li key={m.id} className="grid">
          <TarjetaEnlace to={`/mascotas/${m.id}`} className="flex items-center gap-4">
            <Avatar mascota={m} />
            <div className="grid min-w-0 flex-1 gap-1">
              <p className="font-titulo text-lg leading-snug font-bold wrap-break-word">
                {m.nombre} <span className="font-sans text-base font-normal text-tinta-suave">· {m.raza}</span>
              </p>
              <DatosBasicos mascota={m} />
            </div>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-tinta-suave" />
          </TarjetaEnlace>
        </li>
      ))}
    </ul>
  )
}
