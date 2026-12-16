import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'
import { api, type TipoImagen } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Mascota, Tamano } from '../../api/tipos'
import { Aviso, Boton, Campo, CampoLargo, Casilla, Cargando, Encabezado, FalloCarga, Seleccion, Tarjeta } from '../../components/ui'
import { hoy, TEMPERAMENTOS, textoTamano } from '../../lib/formato'
import { comprimirImagen, MAXIMO_SUBIDA_BYTES } from '../../lib/imagen'
import { useSesion } from '../../lib/sesion'
import { campos } from '../../lib/validacion'
import { CRIOLLO, listaTamanos, OTRA_RAZA, RAZAS, razaDeLista, recomendarTamano } from './razas'
import { SelectorTamano } from './SelectorTamano'

const TIPOS_IMAGEN = 'image/jpeg,image/png,image/webp'
const MAXIMO_BYTES = 20 * 1024 * 1024

const imagen = z.custom<FileList | undefined>()
  .transform((lista) => lista?.[0])
  .refine((a) => !a || TIPOS_IMAGEN.split(',').includes(a.type), 'Elige una imagen JPG, PNG o WebP')
  .refine((a) => !a || a.size <= MAXIMO_BYTES, 'La imagen pesa más de 20 MB. Elige una más liviana')

const esquema = z.object({
  nombre: campos.textoObligatorio('Escribe el nombre', 60),
  raza: z.string().min(1, 'Elige la raza'),
  razaOtra: z.string().trim().max(60, 'Máximo 60 caracteres'),
  tamano: z.enum(['MINI', 'PEQUENO', 'MEDIANO', 'GRANDE', 'GIGANTE'], 'Elige el tamaño'),
  fechaNacimiento: campos.fechaOpcional.refine((f) => !f || f <= hoy(), 'La fecha no puede ser futura'),
  desparasitacionVence: campos.fechaOpcional,
  temperamento: z.enum(['TRANQUILO', 'JUGUETON', 'TIMIDO', 'REACTIVO', '']).transform((v) => v || null),
  notas: campos.textoOpcional(500),
  foto: imagen,
}).refine((d) => d.raza !== OTRA_RAZA || d.razaOtra !== '', { path: ['razaOtra'], message: 'Escribe la raza' })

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
  // Una raza que no está en la lista (registrada antes del desplegable) se muestra como «Otra raza».
  const enLista = mascota ? razaDeLista(mascota.raza) : undefined
  const { register, handleSubmit, control, formState: { errors } } = useForm<z.input<typeof esquema>, unknown, z.output<typeof esquema>>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: mascota?.nombre ?? '',
      raza: enLista ?? (mascota ? OTRA_RAZA : ''),
      razaOtra: enLista ? '' : mascota?.raza ?? '',
      tamano: mascota?.tamano,
      fechaNacimiento: mascota?.fechaNacimiento ?? '',
      desparasitacionVence: mascota?.desparasitacionVence ?? '',
      temperamento: mascota?.temperamento ?? '',
      notas: mascota?.notas ?? '',
    },
  })

  const [raza, nacimiento, tamano] = useWatch({ control, name: ['raza', 'fechaNacimiento', 'tamano'] })
  const recomendacion = recomendarTamano(raza, nacimiento || null)

  const guardar = useMutation({
    mutationFn: async ({ foto, raza, razaOtra, ...resto }: z.output<typeof esquema>) => {
      const datos = { ...resto, raza: raza === OTRA_RAZA ? razaOtra : raza }
      const guardada = mascota ? await api.guardarMascota(mascota.id, datos) : await api.crearMascota(datos, clienteId)
      // Los datos ya quedaron guardados: si una imagen falla se avisa en la ficha, sin repetir el registro.
      const fallos: string[] = []
      const imagenes: [TipoImagen, string, File | undefined][] = [['foto', 'la foto de la mascota', foto]]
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
          <Aviso tono="info">Por ahora solo atendemos perros. No recibimos gatos ni mascotas bravas o que muerdan.</Aviso>
          <Campo etiqueta="Nombre" requerido error={errors.nombre?.message} {...register('nombre')} />
          <Seleccion etiqueta="Raza" requerido ayuda="Si no tiene raza definida, elige Criollo" error={errors.raza?.message} {...register('raza')}>
            <option value="">Elige una opción</option>
            <option value={CRIOLLO}>Criollo (sin raza definida)</option>
            {RAZAS.map((r) => <option key={r.nombre} value={r.nombre}>{r.nombre}</option>)}
            <option value={OTRA_RAZA}>Otra raza (escribirla)</option>
          </Seleccion>
          {raza === OTRA_RAZA && (
            <Campo etiqueta="¿Cuál raza?" requerido error={errors.razaOtra?.message} {...register('razaOtra')} />
          )}
          <Campo etiqueta="Fecha de nacimiento" type="date" max={hoy()} ayuda="Puede ser aproximada"
            error={errors.fechaNacimiento?.message} {...register('fechaNacimiento')} />
          <GuiaTamano raza={raza} recomendacion={recomendacion} />
          <SelectorTamano recomendados={recomendacion?.creciendo ? [] : recomendacion?.adulto} error={errors.tamano?.message}
            {...register('tamano')} />
          <AvisoTamano tamano={tamano} recomendacion={recomendacion} />
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm font-semibold text-tinta">Temperamento</legend>
            {TEMPERAMENTOS.map((t) => (
              <Casilla key={t.valor} type="radio" value={t.valor} {...register('temperamento')}>
                <strong>{t.emoji} {t.texto}:</strong> {t.descripcion}
              </Casilla>
            ))}
            <Casilla type="radio" value="" {...register('temperamento')}>Sin definir</Casilla>
          </fieldset>
          <CampoLargo etiqueta="Notas" ayuda="Alergias u otros cuidados" error={errors.notas?.message} {...register('notas')} />
          <Campo etiqueta="Vence la desparasitación" type="date" error={errors.desparasitacionVence?.message} {...register('desparasitacionVence')} />
          <Campo etiqueta="Foto de la mascota" type="file" accept={TIPOS_IMAGEN} error={errors.foto?.message}
            ayuda={mascota?.tieneFoto ? 'Ya tiene foto. Elige otra solo si quieres reemplazarla' : 'JPG, PNG o WebP (se reduce sola al subirla)'} {...register('foto')} />
          {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
          <Boton type="submit" icono={Save} cargando={guardar.isPending} className="mt-2">{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
        </form>
      </Tarjeta>
    </div>
  )
}

/** Recomendación de tamaño según la raza y la edad, antes del selector. */
function GuiaTamano({ raza, recomendacion: r }: { raza: string; recomendacion: ReturnType<typeof recomendarTamano> }) {
  if (!raza) return null
  if (!r) {
    return (
      <Aviso tono="info">
        {raza === CRIOLLO ? 'En los criollos el tamaño varía mucho.' : 'No tenemos una referencia para esta raza.'} Elige el tamaño por su peso;
        si no lo sabes, guíate por la altura de las siluetas.
      </Aviso>
    )
  }
  const [min, max] = r.kg
  const adulto = `Un ${raza} adulto suele pesar entre ${min} y ${max} kg: tamaño ${listaTamanos(r.adulto)}.`
  return (
    <Aviso tono="info">
      {r.creciendo
        ? <>{adulto} Como tiene {r.meses === 1 ? '1 mes' : `${r.meses} meses`}, todavía está creciendo: elige el tamaño por su peso de hoy y actualízalo cuando crezca.</>
        : adulto}
    </Aviso>
  )
}

/** Advertencia de cobro: siempre visible y más fuerte si el tamaño elegido no coincide con la raza. */
function AvisoTamano({ tamano, recomendacion: r }: { tamano?: Tamano; recomendacion: ReturnType<typeof recomendarTamano> }) {
  const distinto = r && !r.creciendo && tamano && !r.adulto.includes(tamano)
  return (
    <Aviso tono={distinto ? 'alerta' : 'neutro'}>
      {distinto && <p className="font-semibold">Elegiste {textoTamano(tamano).toLowerCase()}, pero esta raza suele ser {listaTamanos(r.adulto)}.</p>}
      <p>
        Elige el tamaño real de tu mascota: de él dependen el precio y la duración del servicio. Lo verificamos al recibirla y, si no
        coincide, se cobra la tarifa del tamaño que corresponde.{' '}
        <Link className="font-semibold underline underline-offset-2" to="/terminos" target="_blank">Ver términos y condiciones</Link>
      </p>
    </Aviso>
  )
}
