import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo } from '../../components/ui'
import { guardarSesion } from '../../lib/sesion'
import { MarcoAuth } from './MarcoAuth'

const esquema = z.object({
  email: z.string().trim().min(1, 'Escribe tu correo'),
  password: z.string().min(1, 'Escribe tu contraseña'),
})

export function Ingresar() {
  const passwordCambiada = useLocation().state?.passwordCambiada === true
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(esquema), defaultValues: { email: '', password: '' },
  })
  const ingresar = useMutation({ mutationFn: api.iniciarSesion, onSuccess: guardarSesion })

  return (
    <MarcoAuth titulo="Ingresar">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((datos) => ingresar.mutate(datos))}>
        {passwordCambiada && !ingresar.isError && <Aviso tono="exito">Cambiaste tu contraseña. Ya puedes ingresar.</Aviso>}
        {ingresar.isError && <Aviso tono="error">{mensajeDe(ingresar.error)}</Aviso>}
        <Campo etiqueta="Correo" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Boton type="submit" disabled={ingresar.isPending}>{ingresar.isPending ? 'Ingresando…' : 'Ingresar'}</Boton>
      </form>
      <div className="mt-4 grid justify-items-center gap-1 text-sm">
        <Link className="p-2 font-medium text-primario underline" to="/recuperar">¿Olvidaste tu contraseña?</Link>
        <Link className="p-2 font-medium text-primario underline" to="/registro">Crear cuenta</Link>
      </div>
    </MarcoAuth>
  )
}
