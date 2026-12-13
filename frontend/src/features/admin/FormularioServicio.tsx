import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Servicio, Tamano } from '../../api/tipos'
import { Aviso, Boton, Campo, CampoLargo, Cargando, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { TAMANOS } from '../../lib/formato'
import { campos } from '../../lib/validacion'

// Una tarifa vacía queda pendiente; a medias es un error. Nunca se propone un valor (ERS 4.1).
const tarifa = z.object({
  duracion: z.string().trim().refine((t) => t === '' || (/^\d+$/.test(t) && +t >= 1 && +t <= 1440), 'Escribe los minutos, de 1 a 1440'),
  valor: z.string().trim().refine((t) => t === '' || /^\d{1,8}$/.test(t), 'Escribe el precio en pesos, sin puntos'),
}).superRefine((t, ctx) => {
  if (t.duracion && !t.valor) ctx.addIssue({ code: 'custom', path: ['valor'], message: 'Falta el precio' })
  if (t.valor && !t.duracion) ctx.addIssue({ code: 'custom', path: ['duracion'], message: 'Falta la duración' })
})

const esquema = z.object({
  nombre: campos.textoObligatorio('Escribe el nombre', 80),
  descripcion: campos.textoOpcional(300),
  tarifas: z.object({ PEQUENO: tarifa, MEDIANO: tarifa, GRANDE: tarifa }),
})

export function FormularioServicio() {
  const { id } = useParams()
  const esNuevo = id === 'nuevo'
  const { data, error, refetch } = useQuery({
    queryKey: ['servicios', 'todos'], queryFn: () => api.servicios(true), enabled: !esNuevo,
  })
  if (esNuevo) return <Formulario />
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  const servicio = data.find((s) => s.id === Number(id))
  return servicio ? <Formulario servicio={servicio} /> : <Aviso tono="error">No encontramos el servicio.</Aviso>
}

function Formulario({ servicio }: { servicio?: Servicio }) {
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const inicial = (tamano: Tamano) => {
    const t = servicio?.tarifas.find((x) => x.tamano === tamano)
    return { duracion: t?.duracionMin?.toString() ?? '', valor: t?.valor?.toString() ?? '' }
  }
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof esquema>, unknown, z.output<typeof esquema>>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: servicio?.nombre ?? '',
      descripcion: servicio?.descripcion ?? '',
      tarifas: { PEQUENO: inicial('PEQUENO'), MEDIANO: inicial('MEDIANO'), GRANDE: inicial('GRANDE') },
    },
  })
  const guardar = useMutation({
    mutationFn: ({ nombre, descripcion, tarifas }: z.output<typeof esquema>) => {
      const definidas = TAMANOS.filter((t) => tarifas[t.valor].valor !== '').map(({ valor: tamano }) => ({
        tamano, duracionMin: Number(tarifas[tamano].duracion), valor: Number(tarifas[tamano].valor),
      }))
      const datos = { nombre, descripcion, tarifas: definidas }
      return servicio ? api.guardarServicio(servicio.id, datos) : api.crearServicio(datos)
    },
    onSuccess: async () => {
      await consultas.invalidateQueries({ queryKey: ['servicios'], refetchType: 'none' })
      navegar('/admin/servicios')
    },
  })

  return (
    <>
      <Encabezado titulo={servicio ? 'Editar servicio' : 'Nuevo servicio'} volver="/admin/servicios" />
      <Tarjeta>
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((datos) => guardar.mutate(datos))}>
          <Campo etiqueta="Nombre" requerido error={errors.nombre?.message} {...register('nombre')} />
          <CampoLargo etiqueta="Descripción" ayuda="Lo que incluye el servicio" error={errors.descripcion?.message} {...register('descripcion')} />
          <p className="text-sm text-slate-600">Si aún no defines la tarifa de un tamaño, déjala vacía: quedará como pendiente.</p>
          {TAMANOS.map(({ valor: tamano, texto }) => (
            <fieldset key={tamano} className="grid grid-cols-2 items-start gap-3 rounded-xl border border-slate-200 p-3">
              <legend className="px-1 font-medium">{texto}</legend>
              <Campo etiqueta="Duración (min)" inputMode="numeric" error={errors.tarifas?.[tamano]?.duracion?.message} {...register(`tarifas.${tamano}.duracion`)} />
              <Campo etiqueta="Precio (COP)" inputMode="numeric" error={errors.tarifas?.[tamano]?.valor?.message} {...register(`tarifas.${tamano}.valor`)} />
            </fieldset>
          ))}
          {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
          <Boton type="submit" disabled={guardar.isPending}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
        </form>
      </Tarjeta>
    </>
  )
}
