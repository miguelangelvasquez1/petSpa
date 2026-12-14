import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { LogIn, UserPlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo } from '../../components/ui'
import { guardarSesion } from '../../lib/sesion'
import { MarcoAuth } from './MarcoAuth'

// Enlaces secundarios (V-20): 44 px de alto, primario-700 y foco visible. Igual en Registro, Recuperar y Restablecer.
const ENLACE = `inline-flex min-h-11 items-center gap-2 rounded-control px-2 font-semibold text-primario-700 underline
  decoration-primario-300 underline-offset-4 transition-colors hover:text-primario-800 hover:decoration-primario-700
  outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario-600`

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
          <Link className={`${ENLACE} justify-self-end text-sm`} to="/recuperar">¿Olvidaste tu contraseña?</Link>
        </div>
        <Boton type="submit" icono={LogIn} cargando={ingresar.isPending} className="w-full">
          {ingresar.isPending ? 'Ingresando…' : 'Ingresar'}
        </Boton>
      </form>
      <div className="mt-6 flex justify-center border-t border-borde pt-4">
        <Link className={ENLACE} to="/registro"><UserPlus aria-hidden="true" className="size-5 shrink-0" />Crear cuenta</Link>
      </div>
    </MarcoAuth>
  )
}
