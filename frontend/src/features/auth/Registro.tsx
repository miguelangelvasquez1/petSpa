import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { ErrorApi, mensajeDe } from '../../api/http'
import { Aviso, Boton, Campo, Casilla } from '../../components/ui'
import { guardarSesion } from '../../lib/sesion'
import { campos } from '../../lib/validacion'
import { MarcoAuth } from './MarcoAuth'

const esquema = z.object({
  nombre: campos.textoObligatorio('Escribe tu nombre', 120),
  telefono: campos.telefono,
  email: campos.email,
  password: campos.password,
  aceptaPolitica: z.literal(true, 'Debes aceptar la política para crear tu cuenta'),
  aceptaWhatsapp: z.boolean(),
})

export function Registro() {
  const { register, handleSubmit, control, formState: { errors } } = useForm<z.input<typeof esquema>, unknown, z.output<typeof esquema>>({
    resolver: zodResolver(esquema),
    // Las dos autorizaciones empiezan sin marcar: deben ser una decisión expresa de la persona (Ley 1581).
    defaultValues: { nombre: '', telefono: '', email: '', password: '', aceptaWhatsapp: false },
  })
  const aceptaPolitica = useWatch({ control, name: 'aceptaPolitica' })
  const registrar = useMutation({ mutationFn: api.registrar, onSuccess: guardarSesion })
  const correoRepetido = registrar.error instanceof ErrorApi && registrar.error.codigo === 'CORREO_YA_REGISTRADO'

  return (
    <MarcoAuth titulo="Crear cuenta">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((datos) => registrar.mutate(datos))}>
        {registrar.isError && (
          <Aviso tono="error">
            {mensajeDe(registrar.error)}
            {correoRepetido && <> <Link className="font-semibold underline" to="/recuperar">Recuperar contraseña</Link></>}
          </Aviso>
        )}
        <Campo etiqueta="Nombre completo" autoComplete="name" requerido error={errors.nombre?.message} {...register('nombre')} />
        <Campo etiqueta="Celular (+57)" type="tel" autoComplete="tel-national" inputMode="tel" requerido
          error={errors.telefono?.message} {...register('telefono')} />
        <Campo etiqueta="Correo" type="email" autoComplete="email" requerido error={errors.email?.message} {...register('email')} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="new-password" ayuda="Mínimo 8 caracteres" requerido
          error={errors.password?.message} {...register('password')} />
        <div>
          <Casilla {...register('aceptaPolitica')}>
            Acepto la{' '}
            <Link className="font-medium text-primario underline" to="/politica-de-datos" target="_blank">política de tratamiento de datos</Link>
          </Casilla>
          <Casilla {...register('aceptaWhatsapp')}>Acepto recibir avisos por WhatsApp (opcional)</Casilla>
        </div>
        <Boton type="submit" disabled={!aceptaPolitica || registrar.isPending}>
          {registrar.isPending ? 'Creando cuenta…' : 'Crear cuenta'}
        </Boton>
      </form>
      <p className="mt-4 text-center text-sm">
        ¿Ya tienes cuenta? <Link className="p-2 font-medium text-primario underline" to="/ingresar">Ingresar</Link>
      </p>
    </MarcoAuth>
  )
}
