import { Link } from 'react-router'
import type { Mascota } from '../../api/tipos'
import { Chip } from '../../components/ui'
import { edad, hoy, textoTamano } from '../../lib/formato'
import { ImagenMascota } from './ImagenMascota'

export function Avatar({ mascota, className = 'size-14' }: { mascota: Mascota; className?: string }) {
  const estilo = `${className} shrink-0 rounded-full object-cover`
  return mascota.tieneFoto
    ? <ImagenMascota id={mascota.id} tipo="foto" alt={`Foto de ${mascota.nombre}`} className={estilo} />
    : <div aria-hidden="true" className={`${estilo} grid place-items-center bg-teal-100 text-xl font-bold text-primario`}>{mascota.nombre[0].toUpperCase()}</div>
}

export function DatosBasicos({ mascota: m }: { mascota: Mascota }) {
  const vencida = (fecha: string | null) => fecha !== null && fecha < hoy()
  return (
    <>
      <p className="text-sm text-slate-600">
        {textoTamano(m.tamano)}{m.fechaNacimiento && ` · ${edad(m.fechaNacimiento)}`}
      </p>
      <div className="flex flex-wrap gap-1 empty:hidden">
        {m.noAdmitir && <Chip tono="error">No admitir</Chip>}
        {m.agresiva && <Chip tono="error">Agresiva</Chip>}
        {vencida(m.vacunacionVence) && <Chip tono="alerta">Vacuna vencida</Chip>}
        {vencida(m.desparasitacionVence) && <Chip tono="alerta">Desparasitación vencida</Chip>}
      </div>
    </>
  )
}

export function ListaMascotas({ mascotas }: { mascotas: Mascota[] }) {
  return (
    <ul className="grid gap-3">
      {mascotas.map((m) => (
        <li key={m.id}>
          <Link to={`/mascotas/${m.id}`} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 hover:border-primario">
            <Avatar mascota={m} />
            <div className="grid min-w-0 gap-1">
              <p className="font-semibold break-words">{m.nombre} <span className="font-normal text-slate-600">· {m.raza}</span></p>
              <DatosBasicos mascota={m} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
