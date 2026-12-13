import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo } from '../../components/ui'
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
          Revisa también la carpeta de correo no deseado.
        </Aviso>
      ) : (
        <form noValidate className="grid gap-4" onSubmit={handleSubmit(({ email }) => recuperar.mutate(email))}>
          {recuperar.isError && <Aviso tono="error">{mensajeDe(recuperar.error)}</Aviso>}
          <Campo etiqueta="Correo de tu cuenta" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Boton type="submit" disabled={recuperar.isPending}>{recuperar.isPending ? 'Enviando…' : 'Enviar enlace'}</Boton>
        </form>
      )}
      <p className="mt-4 text-center text-sm">
        <Link className="p-2 font-medium text-primario underline" to="/ingresar">Volver a ingresar</Link>
      </p>
    </MarcoAuth>
  )
}
