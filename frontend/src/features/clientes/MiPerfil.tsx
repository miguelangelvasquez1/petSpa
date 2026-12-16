import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleHelp, FileText, LifeBuoy, Mail, Save, ShieldCheck, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Perfil } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Casilla, Encabezado, Enlace, FalloCarga, Tarjeta, TituloSeccion } from '../../components/ui'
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
    <div className="mx-auto w-full max-w-xl">
      <Encabezado titulo="Mi perfil" />
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} /> : data ? <Formulario perfil={data} /> : <Cargando />}
      <Tarjeta className="mt-4 grid justify-items-start gap-1">
        <TituloSeccion icono={LifeBuoy}>Ayuda y privacidad</TituloSeccion>
        <Enlace to="/ayuda" icono={CircleHelp}>Ayuda y contacto</Enlace>
        <Enlace to="/terminos" icono={FileText}>Términos y condiciones</Enlace>
        <Enlace to="/politica-de-datos" icono={ShieldCheck}>Política de datos y tus derechos</Enlace>
      </Tarjeta>
    </div>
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
    <Tarjeta relleno={false}>
      <div className="flex items-center gap-3 rounded-t-tarjeta border-b border-borde bg-linear-to-br from-cielo-100 to-superficie p-4 sm:p-6">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-pildora bg-secundario-100 text-secundario-800">
          <UserRound aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-titulo text-lg font-bold wrap-break-word text-tinta">{perfil.nombre}</p>
          <p className="flex items-center gap-1.5 text-sm text-tinta-suave">
            <Mail aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 break-all">Correo: <span className="text-tinta">{email}</span></span>
          </p>
        </div>
      </div>
      <form noValidate className="grid gap-4 p-4 sm:p-6" onSubmit={handleSubmit((datos) => guardar.mutate(datos))}>
        <Campo etiqueta="Nombre completo" autoComplete="name" requerido error={errors.nombre?.message} {...register('nombre')} />
        <Campo etiqueta="Celular (+57)" type="tel" autoComplete="tel-national" requerido error={errors.telefono?.message} {...register('telefono')} />
        <Campo etiqueta="Dirección" autoComplete="street-address" error={errors.direccion?.message} {...register('direccion')} />
        <div className="grid gap-1 rounded-control border border-borde bg-fondo px-3">
          <Casilla {...register('aceptaWhatsapp')}>Acepto recibir avisos por WhatsApp</Casilla>
        </div>
        {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
        {guardar.isSuccess && <Aviso tono="exito">Guardamos tus cambios.</Aviso>}
        <Boton type="submit" icono={Save} cargando={guardar.isPending} className="w-full sm:w-auto sm:justify-self-end">
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </Boton>
      </form>
    </Tarjeta>
  )
}
