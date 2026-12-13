import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Perfil } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Casilla, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { telefonoLegible } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'
import { campos } from '../../lib/validacion'

const esquema = z.object({
  nombre: campos.textoObligatorio('Escribe tu nombre', 120),
  telefono: campos.telefono,
  direccion: campos.textoOpcional(200),
  aceptaWhatsapp: z.boolean(),
})

export function MiPerfil() {
  const { data, error, refetch } = useQuery({ queryKey: ['perfil'], queryFn: api.miPerfil })
  return (
    <>
      <Encabezado titulo="Mi perfil" />
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} /> : data ? <Formulario perfil={data} /> : <Cargando />}
    </>
  )
}

function Formulario({ perfil }: { perfil: Perfil }) {
  const email = useSesion()?.usuario.email
  const consultas = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof esquema>, unknown, z.output<typeof esquema>>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: perfil.nombre,
      telefono: telefonoLegible(perfil.telefono),
      direccion: perfil.direccion ?? '',
      aceptaWhatsapp: perfil.aceptaWhatsapp,
    },
  })
  const guardar = useMutation({
    mutationFn: api.guardarMiPerfil,
    onSuccess: (nuevo) => {
      consultas.setQueryData(['perfil'], nuevo)
    },
  })
  return (
    <Tarjeta>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((datos) => guardar.mutate(datos))}>
        <p className="text-sm text-slate-600">Correo: {email}</p>
        <Campo etiqueta="Nombre completo" autoComplete="name" requerido error={errors.nombre?.message} {...register('nombre')} />
        <Campo etiqueta="Celular (+57)" type="tel" autoComplete="tel-national" requerido error={errors.telefono?.message} {...register('telefono')} />
        <Campo etiqueta="Dirección" autoComplete="street-address" error={errors.direccion?.message} {...register('direccion')} />
        <Casilla {...register('aceptaWhatsapp')}>Acepto recibir avisos por WhatsApp</Casilla>
        {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
        {guardar.isSuccess && <Aviso tono="exito">Guardamos tus cambios.</Aviso>}
        <Boton type="submit" disabled={guardar.isPending}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
      </form>
    </Tarjeta>
  )
}
