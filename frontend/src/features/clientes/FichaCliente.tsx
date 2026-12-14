import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, BotonEnlace, Cargando, Casilla, Chip, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { telefonoLegible } from '../../lib/formato'
import { ListaMascotas } from '../mascotas/resumen'

export function FichaCliente() {
  const id = Number(useParams().id)
  const cliente = useQuery({ queryKey: ['clientes', id], queryFn: () => api.cliente(id) })
  const mascotas = useQuery({ queryKey: ['mascotas', 'de', id], queryFn: () => api.mascotasDe(id) })
  const consultas = useQueryClient()
  // HU-18: queda registrado con fecha y autor.
  const complicado = useMutation({
    mutationFn: (valor: boolean) => api.marcarComplicado(id, valor),
    onSuccess: async (nuevo) => {
      consultas.setQueryData(['clientes', id], nuevo)
      await consultas.invalidateQueries({ queryKey: ['historial'] })
    },
  })
  if (cliente.error) return <FalloCarga mensaje={mensajeDe(cliente.error)} reintentar={cliente.refetch} />
  if (!cliente.data) return <Cargando />
  const c = cliente.data

  return (
    <div className="grid gap-4">
      <Encabezado titulo={c.nombre} volver="/clientes">
        <BotonEnlace to="agendar">Agendar cita</BotonEnlace>
        <BotonEnlace variante="secundario" to="editar">Editar</BotonEnlace>
      </Encabezado>
      <Tarjeta className="grid gap-2">
        <p>Celular: <a className="text-primario underline" href={`tel:${c.telefono}`}>{telefonoLegible(c.telefono)}</a></p>
        <p className="break-words">Dirección: {c.direccion ?? 'Sin registrar'}</p>
        <div className="flex flex-wrap gap-1">
          <Chip tono="neutro">{c.tieneCuenta ? 'Tiene cuenta' : 'Sin cuenta'}</Chip>
          <Chip tono={c.aceptaWhatsapp ? 'exito' : 'neutro'}>{c.aceptaWhatsapp ? 'Acepta WhatsApp' : 'No acepta WhatsApp'}</Chip>
        </div>
        <Casilla checked={c.propietarioComplicado} disabled={complicado.isPending} onChange={(e) => complicado.mutate(e.target.checked)}>
          Propietario complicado (alerta interna, solo la ve el personal)
        </Casilla>
        {complicado.isError && <Aviso tono="error">{mensajeDe(complicado.error)}</Aviso>}
      </Tarjeta>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Mascotas</h2>
        <BotonEnlace to={`/mascotas/nueva?clienteId=${id}`}>+ Mascota</BotonEnlace>
      </div>
      {mascotas.error ? <FalloCarga mensaje={mensajeDe(mascotas.error)} reintentar={mascotas.refetch} />
        : !mascotas.data ? <Cargando />
          : mascotas.data.length > 0 ? <ListaMascotas mascotas={mascotas.data} />
            : <Tarjeta className="text-slate-600">Este cliente aún no tiene mascotas registradas.</Tarjeta>}
    </div>
  )
}
