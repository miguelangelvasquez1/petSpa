import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
  const datos: [string, string | null][] = [
    ['Nacimiento', m.fechaNacimiento && fecha(m.fechaNacimiento)],
    ['Vence la vacuna', m.vacunacionVence && fecha(m.vacunacionVence)],
    ['Vence la desparasitación', m.desparasitacionVence && fecha(m.desparasitacionVence)],
    ['Notas', m.notas],
  ]

  return (
    <div className="grid gap-4">
      <Encabezado titulo={m.nombre} volver={volver}>
        <BotonEnlace variante="secundario" to="editar">Editar</BotonEnlace>
      </Encabezado>
      {avisoImagen && <Aviso tono="alerta">{avisoImagen}</Aviso>}
      <AlertaCarnet vacunacionVence={m.vacunacionVence} desparasitacionVence={m.desparasitacionVence} />
      <Tarjeta className="flex items-center gap-4">
        <Avatar mascota={m} className="size-20" />
        <div className="grid min-w-0 gap-1">
          <p className="font-semibold break-words">{m.raza}</p>
          <DatosBasicos mascota={m} />
        </div>
      </Tarjeta>
      <Tarjeta>
        <dl className="grid gap-3">
          {datos.map(([nombre, valor]) => (
            <div key={nombre}>
              <dt className="text-sm text-slate-600">{nombre}</dt>
              <dd className="break-words whitespace-pre-line">{valor ?? 'Sin registrar'}</dd>
            </div>
          ))}
        </dl>
      </Tarjeta>
      <Tarjeta className="grid gap-3">
        <h2 className="font-semibold">Carnet de vacunación</h2>
        {m.tieneCarnet
          ? <ImagenMascota id={m.id} tipo="carnet" alt={`Carnet de vacunación de ${m.nombre}`} className="min-h-32 w-full rounded-xl object-contain" />
          : <p className="text-slate-600">Sin foto del carnet. Puedes agregarla en Editar.</p>}
      </Tarjeta>

      {!esCliente && <AlertasInternas mascota={m} />}
      {!esCliente && <HistorialMascota mascotaId={m.id} />}

      {eliminar.isError && <Aviso tono="error">{mensajeDe(eliminar.error)}</Aviso>}
      {confirmando ? (
        <Tarjeta className="grid gap-3">
          <p>¿Eliminar a {m.nombre}? Dejará de aparecer en la lista.</p>
          <div className="flex flex-wrap gap-2">
            <Boton variante="peligro" disabled={eliminar.isPending} onClick={() => eliminar.mutate()}>Sí, eliminar</Boton>
            <Boton variante="secundario" onClick={() => setConfirmando(false)}>Cancelar</Boton>
          </div>
        </Tarjeta>
      ) : (
        <Boton variante="peligro" className="justify-self-start" onClick={() => setConfirmando(true)}>Eliminar mascota</Boton>
      )}
    </div>
  )
}
