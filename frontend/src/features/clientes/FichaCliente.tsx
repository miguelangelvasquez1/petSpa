import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, MapPin, MessageCircle, PawPrint, Pencil, Phone, Plus, ShieldAlert, UserCheck, UserX } from 'lucide-react'
import { useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, BotonEnlace, Cargando, Casilla, Chip, Encabezado, EstadoVacio, FalloCarga, Tarjeta } from '../../components/ui'
import { telefonoLegible } from '../../lib/formato'
import { ListaMascotas } from '../mascotas/resumen'
import { Inicial } from './ListaClientes'

const icono = 'size-3.5 shrink-0'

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
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <Encabezado titulo={c.nombre} volver="/clientes" />

      <Tarjeta className="grid gap-4 overflow-hidden p-0!">
        <div className="flex flex-wrap items-center gap-4 bg-cielo-50 p-4 sm:p-5">
          <Inicial nombre={c.nombre} className="size-16 text-2xl ring-2 ring-superficie shadow-suave sm:size-20 sm:text-3xl" />
          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            <Chip tono="neutro">
              {c.tieneCuenta ? <UserCheck aria-hidden="true" className={icono} /> : <UserX aria-hidden="true" className={icono} />}
              {c.tieneCuenta ? 'Tiene cuenta' : 'Sin cuenta'}
            </Chip>
            <Chip tono={c.aceptaWhatsapp ? 'exito' : 'neutro'}>
              <MessageCircle aria-hidden="true" className={icono} />
              {c.aceptaWhatsapp ? 'Acepta WhatsApp' : 'No acepta WhatsApp'}
            </Chip>
          </div>
          <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
            <BotonEnlace to="agendar" icono={CalendarPlus} className="flex-1 whitespace-nowrap sm:flex-none">Agendar cita</BotonEnlace>
            <BotonEnlace variante="secundario" icono={Pencil} to="editar">Editar</BotonEnlace>
          </div>
        </div>
        <dl className="grid gap-4 px-4 pb-4 sm:grid-cols-2 sm:px-5 sm:pb-5">
          <div className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primario-50 text-primario-700">
              <Phone aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-sm text-tinta-suave">Celular:</dt>
              <dd>
                <a className="font-medium text-primario-700 underline underline-offset-2 hover:text-primario-800" href={`tel:${c.telefono}`}>
                  {telefonoLegible(c.telefono)}
                </a>
              </dd>
            </div>
          </div>
          <div className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primario-50 text-primario-700">
              <MapPin aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-sm text-tinta-suave">Dirección:</dt>
              <dd className={`break-words ${c.direccion ? 'font-medium' : 'text-tinta-suave'}`}>{c.direccion ?? 'Sin registrar'}</dd>
            </div>
          </div>
        </dl>
      </Tarjeta>

      <Tarjeta className={`grid gap-1 ${c.propietarioComplicado ? 'border-error-200! bg-error-50!' : ''}`}>
        <h2 className={`flex items-center gap-2 text-lg font-bold ${c.propietarioComplicado ? 'text-error-800' : ''}`}>
          <ShieldAlert aria-hidden="true" className={`size-5 ${c.propietarioComplicado ? 'text-error-700' : 'text-primario-700'}`} />
          Alerta interna
        </h2>
        <Casilla checked={c.propietarioComplicado} disabled={complicado.isPending} onChange={(e) => complicado.mutate(e.target.checked)}>
          Propietario complicado (alerta interna, solo la ve el personal)
        </Casilla>
        {complicado.isError && <Aviso tono="error">{mensajeDe(complicado.error)}</Aviso>}
      </Tarjeta>

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <PawPrint aria-hidden="true" className="size-5 text-primario-700" />Mascotas
          </h2>
          <BotonEnlace to={`/mascotas/nueva?clienteId=${id}`} icono={Plus}><span className="sr-only">+ </span>Mascota</BotonEnlace>
        </div>
        {mascotas.error ? <FalloCarga mensaje={mensajeDe(mascotas.error)} reintentar={mascotas.refetch} />
          : !mascotas.data ? <Cargando />
            : mascotas.data.length > 0 ? <ListaMascotas mascotas={mascotas.data} />
              : <EstadoVacio icono={PawPrint} titulo="Este cliente aún no tiene mascotas registradas." />}
      </section>
    </div>
  )
}
