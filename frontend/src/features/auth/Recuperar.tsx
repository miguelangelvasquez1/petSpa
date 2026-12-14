import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Send } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo } from '../../components/ui'
import { campos } from '../../lib/validacion'
import { MarcoAuth } from './MarcoAuth'

// Enlaces secundarios (V-20), igual que en Ingresar.
const ENLACE = `inline-flex min-h-11 items-center gap-2 rounded-control px-2 font-semibold text-primario-700 underline
  decoration-primario-300 underline-offset-4 transition-colors hover:text-primario-800 hover:decoration-primario-700
  outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario-600`

const esquema = z.object({ email: campos.email })

export function Recuperar() {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(esquema), defaultValues: { email: '' },
  })
  const recuperar = useMutation({ mutationFn: api.recuperar })

  return (
    <MarcoAuth titulo="Recuperar contraseña">
      {recuperar.isSuccess ? (
        <Aviso tono="exito">
          Si ese correo tiene una cuenta, te enviamos un enlace para cambiar la contraseña. Vence en 30 minutos.
          Revisa también la carpeta de correo no deseado.
        </Aviso>
      ) : (
        <form noValidate className="grid gap-4" onSubmit={handleSubmit(({ email }) => recuperar.mutate(email))}>
          {recuperar.isError && <Aviso tono="error">{mensajeDe(recuperar.error)}</Aviso>}
          <Campo etiqueta="Correo de tu cuenta" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Boton type="submit" icono={Send} cargando={recuperar.isPending} className="w-full">
            {recuperar.isPending ? 'Enviando…' : 'Enviar enlace'}
          </Boton>
        </form>
      )}
      <div className="mt-6 flex justify-center border-t border-borde pt-4">
        <Link className={ENLACE} to="/ingresar"><ArrowLeft aria-hidden="true" className="size-5 shrink-0" />Volver a ingresar</Link>
      </div>
    </MarcoAuth>
  )
}
