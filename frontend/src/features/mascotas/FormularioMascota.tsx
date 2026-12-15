import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'
import { api, type TipoImagen } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Mascota } from '../../api/tipos'
import { Aviso, Boton, Campo, CampoLargo, Cargando, Encabezado, FalloCarga, Seleccion, Tarjeta } from '../../components/ui'
import { hoy, TAMANOS } from '../../lib/formato'
import { comprimirImagen, MAXIMO_SUBIDA_BYTES } from '../../lib/imagen'
import { useSesion } from '../../lib/sesion'
import { campos } from '../../lib/validacion'

const TIPOS_IMAGEN = 'image/jpeg,image/png,image/webp'
const MAXIMO_BYTES = 20 * 1024 * 1024

const imagen = z.custom<FileList | undefined>()
  .transform((lista) => lista?.[0])
  .refine((a) => !a || TIPOS_IMAGEN.split(',').includes(a.type), 'Elige una imagen JPG, PNG o WebP')
  .refine((a) => !a || a.size <= MAXIMO_BYTES, 'La imagen pesa más de 20 MB. Elige una más liviana')

const esquema = z.object({
  nombre: campos.textoObligatorio('Escribe el nombre', 60),
  raza: campos.textoObligatorio('Escribe la raza', 60),
  tamano: z.enum(['PEQUENO', 'MEDIANO', 'GRANDE'], 'Elige el tamaño'),
  fechaNacimiento: campos.fechaOpcional.refine((f) => !f || f <= hoy(), 'La fecha no puede ser futura'),
  vacunacionVence: campos.fechaOpcional,
  desparasitacionVence: campos.fechaOpcional,
  notas: campos.textoOpcional(500),
  foto: imagen,
  carnet: imagen,
})

export function MascotaNueva() {
  const esCliente = useSesion()?.usuario.rol === 'CLIENTE'
  const clienteId = Number(useSearchParams()[0].get('clienteId')) || undefined
  if (esCliente) return <Formulario volver="/mascotas" />
  if (!clienteId) {
    return <div className="mx-auto w-full max-w-xl"><Aviso tono="error">Para registrar una mascota, abre primero la ficha de su dueño.</Aviso></div>
  }
  return <Formulario clienteId={clienteId} volver={`/clientes/${clienteId}`} />
}

export function EditarMascota() {
  const id = Number(useParams().id)
  const { data, error, refetch } = useQuery({ queryKey: ['mascotas', id], queryFn: () => api.mascota(id) })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  return data ? <Formulario mascota={data} volver={`/mascotas/${id}`} /> : <Cargando />
}

function Formulario({ mascota, clienteId, volver }: { mascota?: Mascota; clienteId?: number; volver: string }) {
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof esquema>, unknown, z.output<typeof esquema>>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: mascota?.nombre ?? '',
      raza: mascota?.raza ?? '',
      tamano: mascota?.tamano,
      fechaNacimiento: mascota?.fechaNacimiento ?? '',
      vacunacionVence: mascota?.vacunacionVence ?? '',
      desparasitacionVence: mascota?.desparasitacionVence ?? '',
      notas: mascota?.notas ?? '',
    },
  })

  const guardar = useMutation({
    mutationFn: async ({ foto, carnet, ...datos }: z.output<typeof esquema>) => {
      const guardada = mascota ? await api.guardarMascota(mascota.id, datos) : await api.crearMascota(datos, clienteId)
      // Los datos ya quedaron guardados: si una imagen falla se avisa en la ficha, sin repetir el registro.
      const fallos: string[] = []
      const imagenes: [TipoImagen, string, File | undefined][] = [
        ['foto', 'la foto de la mascota', foto], ['carnet', 'la foto del carnet', carnet],
      ]
      for (const [tipo, nombre, archivo] of imagenes) {
        if (!archivo) continue
        try {
          const comprimida = await comprimirImagen(archivo)
          if (comprimida.size > MAXIMO_SUBIDA_BYTES) {
            fallos.push(`No pudimos guardar ${nombre}. Sigue pesando más de 5 MB aun reducida; elige otra imagen.`)
            continue
          }
          await api.subirImagen(guardada.id, tipo, comprimida)
        } catch (error) {
          fallos.push(`No pudimos guardar ${nombre}. ${mensajeDe(error)}`)
        }
      }
      return { id: guardada.id, avisoImagen: fallos.join(' ') || undefined }
    },
    onSuccess: async ({ id, avisoImagen }) => {
      await consultas.invalidateQueries({ queryKey: ['mascotas'], refetchType: 'none' })
      navegar(`/mascotas/${id}`, { replace: true, state: { avisoImagen } })
    },
  })

  return (
    <div className="mx-auto w-full max-w-xl">
      <Encabezado titulo={mascota ? `Editar a ${mascota.nombre}` : 'Nueva mascota'} volver={volver} />
      <Tarjeta relleno={false} className="p-4 sm:p-6">
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((datos) => guardar.mutate(datos))}>
          <Campo etiqueta="Nombre" requerido error={errors.nombre?.message} {...register('nombre')} />
          <Campo etiqueta="Raza" requerido ayuda="Si no tiene raza definida, escribe Criollo" error={errors.raza?.message} {...register('raza')} />
          <Seleccion etiqueta="Tamaño" requerido error={errors.tamano?.message} {...register('tamano')}>
            <option value="">Elige una opción</option>
            {TAMANOS.map((t) => <option key={t.valor} value={t.valor}>{t.texto}</option>)}
          </Seleccion>
          <Campo etiqueta="Fecha de nacimiento" type="date" max={hoy()} ayuda="Puede ser aproximada"
            error={errors.fechaNacimiento?.message} {...register('fechaNacimiento')} />
          <CampoLargo etiqueta="Notas" ayuda="Alergias, temperamento u otros cuidados" error={errors.notas?.message} {...register('notas')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Vence la vacuna" type="date" error={errors.vacunacionVence?.message} {...register('vacunacionVence')} />
            <Campo etiqueta="Vence la desparasitación" type="date" error={errors.desparasitacionVence?.message} {...register('desparasitacionVence')} />
          </div>
          <Campo etiqueta="Foto de la mascota" type="file" accept={TIPOS_IMAGEN} error={errors.foto?.message}
            ayuda={mascota?.tieneFoto ? 'Ya tiene foto. Elige otra solo si quieres reemplazarla' : 'JPG, PNG o WebP (se reduce sola al subirla)'} {...register('foto')} />
          <Campo etiqueta="Foto del carnet" type="file" accept={TIPOS_IMAGEN} error={errors.carnet?.message}
            ayuda={mascota?.tieneCarnet ? 'Ya tiene carnet. Elige otro solo si quieres reemplazarlo' : 'JPG, PNG o WebP (se reduce sola al subirla)'} {...register('carnet')} />
          {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
          <Boton type="submit" icono={Save} cargando={guardar.isPending} className="mt-2">{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
        </form>
      </Tarjeta>
    </div>
  )
}
