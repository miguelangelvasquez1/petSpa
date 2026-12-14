import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, SlidersHorizontal, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Cliente } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Casilla, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { telefonoLegible } from '../../lib/formato'
import { campos } from '../../lib/validacion'

const esquema = z.object({
  nombre: campos.textoObligatorio('Escribe el nombre', 120),
  telefono: campos.telefono,
  direccion: campos.textoOpcional(200),
  aceptaWhatsapp: z.boolean(),
  propietarioComplicado: z.boolean(),
})

const LEYENDA = 'mb-1 flex items-center gap-2 font-titulo text-base font-bold text-tinta'

export function ClienteNuevo() {
  return <Formulario volver="/clientes" />
}

export function EditarCliente() {
  const id = Number(useParams().id)
  const { data, error, refetch } = useQuery({ queryKey: ['clientes', id], queryFn: () => api.cliente(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  return data ? <Formulario cliente={data} volver={`/clientes/${id}`} /> : <Cargando />
}

function Formulario({ cliente, volver }: { cliente?: Cliente; volver: string }) {
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof esquema>, unknown, z.output<typeof esquema>>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: cliente?.nombre ?? '',
      telefono: cliente ? telefonoLegible(cliente.telefono) : '',
      direccion: cliente?.direccion ?? '',
      aceptaWhatsapp: cliente?.aceptaWhatsapp ?? false,
      propietarioComplicado: cliente?.propietarioComplicado ?? false,
    },
  })
  const guardar = useMutation({
    mutationFn: (datos: z.output<typeof esquema>) => cliente ? api.guardarCliente(cliente.id, datos) : api.crearCliente(datos),
    onSuccess: async ({ id }) => {
      await consultas.invalidateQueries({ queryKey: ['clientes'], refetchType: 'none' })
      navegar(`/clientes/${id}`, { replace: true })
    },
  })

  return (
    <div className="mx-auto w-full max-w-xl">
      <Encabezado titulo={cliente ? `Editar a ${cliente.nombre}` : 'Nuevo cliente'} volver={volver} />
      <Tarjeta relleno={false} className="p-4 sm:p-6">
        <form noValidate className="grid gap-6" onSubmit={handleSubmit((datos) => guardar.mutate(datos))}>
          <fieldset className="grid gap-4">
            <legend className={`${LEYENDA} float-left w-full`}><UserRound aria-hidden="true" className="size-5 text-primario-700" />Datos de contacto</legend>
            <Campo etiqueta="Nombre completo" requerido error={errors.nombre?.message} {...register('nombre')} />
            <Campo etiqueta="Celular (+57)" type="tel" requerido error={errors.telefono?.message} {...register('telefono')} />
            <Campo etiqueta="Dirección" error={errors.direccion?.message} {...register('direccion')} />
          </fieldset>
          <fieldset className="grid gap-1 border-t border-borde pt-4">
            <legend className={`${LEYENDA} float-left w-full`}>
              <SlidersHorizontal aria-hidden="true" className="size-5 text-primario-700" />Avisos y alertas
            </legend>
            <Casilla {...register('aceptaWhatsapp')}>El cliente acepta recibir avisos por WhatsApp</Casilla>
            <Casilla {...register('propietarioComplicado')}>Propietario complicado (alerta interna, el cliente no la ve)</Casilla>
          </fieldset>
          {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
          <Boton type="submit" icono={Save} cargando={guardar.isPending}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
        </form>
      </Tarjeta>
    </div>
  )
}
