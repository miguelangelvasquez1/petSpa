import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo } from '../../components/ui'
import { guardarSesion } from '../../lib/sesion'
import { campos } from '../../lib/validacion'
import { MarcoAuth } from './MarcoAuth'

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
          <Boton type="submit" disabled={restablecer.isPending}>{restablecer.isPending ? 'Guardando…' : 'Cambiar contraseña'}</Boton>
        </form>
      ) : (
        <Aviso tono="error">El enlace está incompleto. Ábrelo de nuevo desde el correo o pide otro.</Aviso>
      )}
      <p className="mt-4 text-center text-sm">
        <Link className="p-2 font-medium text-primario underline" to="/recuperar">Pedir otro enlace</Link>
      </p>
    </MarcoAuth>
  )
}
