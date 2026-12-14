import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, MapPin, MessageCircle, PawPrint, Pencil, Phone, Plus, ShieldAlert, UserCheck, UserX } from 'lucide-react'
import { useParams } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import {
  Aviso, BotonEnlace, Cargando, Casilla, Chip, DatoFicha, Encabezado, EstadoVacio, FalloCarga, Inicial, Tarjeta, TituloSeccion,
} from '../../components/ui'
import { telefonoLegible } from '../../lib/formato'
import { ListaMascotas } from '../mascotas/resumen'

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

      <Tarjeta relleno={false} className="grid gap-4 overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 bg-cielo-50 p-4 sm:p-5">
          <Inicial nombre={c.nombre} grande />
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
          <DatoFicha icono={Phone} nombre="Celular:">
            <a className="font-medium text-primario-700 underline underline-offset-2 hover:text-primario-800" href={`tel:${c.telefono}`}>
              {telefonoLegible(c.telefono)}
            </a>
          </DatoFicha>
          <DatoFicha icono={MapPin} nombre="Dirección:" claseValor={c.direccion ? 'font-medium' : 'text-tinta-suave'}>
            {c.direccion ?? 'Sin registrar'}
          </DatoFicha>
        </dl>
      </Tarjeta>

      <Tarjeta tono={c.propietarioComplicado ? 'error' : 'normal'} className="grid gap-1">
        <TituloSeccion icono={ShieldAlert} alerta={c.propietarioComplicado}>Alerta interna</TituloSeccion>
        <Casilla checked={c.propietarioComplicado} disabled={complicado.isPending} onChange={(e) => complicado.mutate(e.target.checked)}>
          Propietario complicado (alerta interna, solo la ve el personal)
        </Casilla>
        {complicado.isError && <Aviso tono="error">{mensajeDe(complicado.error)}</Aviso>}
      </Tarjeta>

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <TituloSeccion icono={PawPrint}>Mascotas</TituloSeccion>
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
