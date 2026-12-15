import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Send } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo, Enlace } from '../../components/ui'
import { campos } from '../../lib/validacion'
import { MarcoAuth } from './MarcoAuth'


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
          Revisa también la carpeta de correo no deseado. Si no llega, espera un minuto antes de pedir otro.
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
        <Enlace to="/ingresar" icono={ArrowLeft}>Volver a ingresar</Enlace>
      </div>
    </MarcoAuth>
  )
}
