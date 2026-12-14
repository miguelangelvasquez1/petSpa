import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { KeyRound, MailPlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo } from '../../components/ui'
import { guardarSesion } from '../../lib/sesion'
import { campos } from '../../lib/validacion'
import { MarcoAuth } from './MarcoAuth'

// Enlaces secundarios (V-20), igual que en Ingresar.
const ENLACE = `inline-flex min-h-11 items-center gap-2 rounded-control px-2 font-semibold text-primario-700 underline
  decoration-primario-300 underline-offset-4 transition-colors hover:text-primario-800 hover:decoration-primario-700
  outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario-600`

const esquema = z.object({ password: campos.password, repetida: z.string() })
  .refine((d) => d.password === d.repetida, { path: ['repetida'], message: 'Las contraseñas no coinciden' })

export function Restablecer() {
  const token = useSearchParams()[0].get('token')
  const navegar = useNavigate()
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(esquema), defaultValues: { password: '', repetida: '' },
  })
  const restablecer = useMutation({
    mutationFn: (password: string) => api.restablecer(token!, password),
    onSuccess: () => {
      guardarSesion(null)
      navegar('/ingresar', { replace: true, state: { passwordCambiada: true } })
    },
  })

  return (
    <MarcoAuth titulo="Elegir nueva contraseña">
      {token ? (
        <form noValidate className="grid gap-4" onSubmit={handleSubmit(({ password }) => restablecer.mutate(password))}>
          {restablecer.isError && <Aviso tono="error">{mensajeDe(restablecer.error)}</Aviso>}
          <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" ayuda="Mínimo 8 caracteres"
            error={errors.password?.message} {...register('password')} />
          <Campo etiqueta="Repite la contraseña" type="password" autoComplete="new-password"
            error={errors.repetida?.message} {...register('repetida')} />
          <Boton type="submit" icono={KeyRound} cargando={restablecer.isPending} className="w-full">
            {restablecer.isPending ? 'Guardando…' : 'Cambiar contraseña'}
          </Boton>
        </form>
      ) : (
        <Aviso tono="error">El enlace está incompleto. Ábrelo de nuevo desde el correo o pide otro.</Aviso>
      )}
      <div className="mt-6 flex justify-center border-t border-borde pt-4">
        <Link className={ENLACE} to="/recuperar"><MailPlus aria-hidden="true" className="size-5 shrink-0" />Pedir otro enlace</Link>
      </div>
    </MarcoAuth>
  )
}
