import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react'
import { Cake, FileImage, NotebookPen, Pencil, Pill, Syringe, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Mascota } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, Cargando, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { fecha } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'
import { AlertaCarnet } from './carnet'
import { AlertasInternas, HistorialMascota } from './HistorialMascota'
import { ImagenMascota } from './ImagenMascota'
import { Avatar, DatosBasicos } from './resumen'

export function FichaMascota() {
  const id = Number(useParams().id)
  const { data, error, refetch } = useQuery({ queryKey: ['mascotas', id], queryFn: () => api.mascota(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  return data ? <Ficha mascota={data} /> : <Cargando />
}

function Ficha({ mascota: m }: { mascota: Mascota }) {
  const esCliente = useSesion()?.usuario.rol === 'CLIENTE'
  const volver = esCliente ? '/mascotas' : `/clientes/${m.clienteId}`
  const avisoImagen: string | undefined = useLocation().state?.avisoImagen
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const [confirmando, setConfirmando] = useState(false)
  const eliminar = useMutation({
    mutationFn: () => api.eliminarMascota(m.id),
    onSuccess: async () => {
      await consultas.invalidateQueries({ queryKey: ['mascotas'], refetchType: 'none' })
      navegar(volver, { replace: true })
    },
  })
  const datos: [string, string | null, LucideIcon][] = [
    ['Nacimiento', m.fechaNacimiento && fecha(m.fechaNacimiento), Cake],
    ['Vence la vacuna', m.vacunacionVence && fecha(m.vacunacionVence), Syringe],
    ['Vence la desparasitación', m.desparasitacionVence && fecha(m.desparasitacionVence), Pill],
    ['Notas', m.notas, NotebookPen],
  ]

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <Encabezado titulo={m.nombre} volver={volver}>
        <BotonEnlace variante="secundario" icono={Pencil} to="editar">Editar</BotonEnlace>
      </Encabezado>
      {avisoImagen && <Aviso tono="alerta">{avisoImagen}</Aviso>}
      <AlertaCarnet vacunacionVence={m.vacunacionVence} desparasitacionVence={m.desparasitacionVence} />

      <Tarjeta className="grid gap-4 overflow-hidden p-0!">
        <div className="flex items-center gap-4 bg-cielo-50 p-4 sm:p-5">
          <Avatar mascota={m} className="size-20 sm:size-24" />
          <div className="grid min-w-0 gap-1">
            <p className="font-titulo text-lg font-bold break-words">{m.raza}</p>
            <DatosBasicos mascota={m} />
          </div>
        </div>
        <dl className="grid gap-4 px-4 pb-4 sm:grid-cols-2 sm:px-5 sm:pb-5">
          {datos.map(([nombre, valor, Icono]) => (
            <div key={nombre} className={`flex gap-3 ${nombre === 'Notas' ? 'sm:col-span-2' : ''}`}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primario-50 text-primario-700">
                <Icono aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <dt className="text-sm text-tinta-suave">{nombre}</dt>
                <dd className={`break-words whitespace-pre-line ${valor ? 'font-medium' : 'text-tinta-suave'}`}>{valor ?? 'Sin registrar'}</dd>
              </div>
            </div>
          ))}
        </dl>
      </Tarjeta>

      {!esCliente && <AlertasInternas mascota={m} />}

      <Tarjeta className="grid gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <FileImage aria-hidden="true" className="size-5 text-primario-700" />Carnet de vacunación
        </h2>
        {m.tieneCarnet
          ? <ImagenMascota id={m.id} tipo="carnet" alt={`Carnet de vacunación de ${m.nombre}`}
              className="max-h-96 min-h-32 w-full rounded-control border border-borde bg-fondo object-contain" />
          : <p className="text-tinta-suave">Sin foto del carnet. Puedes agregarla en Editar.</p>}
      </Tarjeta>

      {!esCliente && <HistorialMascota mascotaId={m.id} />}

      <div className="grid gap-3 border-t border-borde pt-4">
        {eliminar.isError && <Aviso tono="error">{mensajeDe(eliminar.error)}</Aviso>}
        {confirmando ? (
          <Tarjeta className="grid gap-3 border-error-200! bg-error-50!">
            <p className="font-medium">¿Eliminar a {m.nombre}? Dejará de aparecer en la lista.</p>
            <div className="flex flex-wrap gap-2">
              <Boton variante="peligro" icono={Trash2} disabled={eliminar.isPending} onClick={() => eliminar.mutate()}>Sí, eliminar</Boton>
              <Boton variante="secundario" onClick={() => setConfirmando(false)}>Cancelar</Boton>
            </div>
          </Tarjeta>
        ) : (
          <Boton variante="peligro" icono={Trash2} className="justify-self-start" onClick={() => setConfirmando(true)}>Eliminar mascota</Boton>
        )}
      </div>
    </div>
  )
}
