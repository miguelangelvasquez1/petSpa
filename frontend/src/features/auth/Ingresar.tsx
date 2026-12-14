import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { LogIn, UserPlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useLocation } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo, Enlace } from '../../components/ui'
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
        <div className="grid gap-1">
          <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          <Enlace className="justify-self-end text-sm" to="/recuperar">¿Olvidaste tu contraseña?</Enlace>
        </div>
        <Boton type="submit" icono={LogIn} cargando={ingresar.isPending} className="w-full">
          {ingresar.isPending ? 'Ingresando…' : 'Ingresar'}
        </Boton>
      </form>
      <div className="mt-6 flex justify-center border-t border-borde pt-4">
        <Enlace to="/registro" icono={UserPlus}>Crear cuenta</Enlace>
      </div>
    </MarcoAuth>
  )
}
