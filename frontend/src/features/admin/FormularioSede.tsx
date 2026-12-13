import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { DiaSemana, Horario, Sede } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Casilla, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { DIAS, hora } from '../../lib/formato'
import { campos } from '../../lib/validacion'

// Un día sin marcar no se atiende. Nunca se propone un horario: los reales están pendientes (ERS 4.1).
const dia = z.object({ atiende: z.boolean(), apertura: z.string(), cierre: z.string() }).superRefine((d, ctx) => {
  if (!d.atiende) return
  if (!d.apertura) ctx.addIssue({ code: 'custom', path: ['apertura'], message: 'Falta la hora de apertura' })
  if (!d.cierre) ctx.addIssue({ code: 'custom', path: ['cierre'], message: 'Falta la hora de cierre' })
  if (d.apertura && d.cierre && d.apertura >= d.cierre) {
    ctx.addIssue({ code: 'custom', path: ['cierre'], message: 'Debe ser después de la apertura' })
  }
})

const esquema = z.object({
  nombre: campos.textoObligatorio('Escribe el nombre', 80),
  direccion: campos.textoObligatorio('Escribe la dirección', 200),
  /** Posición 0 = lunes … 6 = domingo. */
  dias: z.array(dia).length(7),
})

type Entrada = z.input<typeof esquema>
type Salida = z.output<typeof esquema>

export function FormularioSede() {
  const { id } = useParams()
  const esNueva = id === 'nueva'
  const { data, error, refetch } = useQuery({
    queryKey: ['sedes', 'todas'], queryFn: () => api.sedes(true), enabled: !esNueva,
  })
  if (esNueva) return <Formulario />
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  const sede = data.find((s) => s.id === Number(id))
  return sede ? <Formulario sede={sede} /> : <Aviso tono="error">No encontramos la sede.</Aviso>
}

function Formulario({ sede }: { sede?: Sede }) {
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const inicial = (d: DiaSemana) => {
    const h = sede?.horarios.find((x) => x.diaSemana === d)
    return { atiende: !!h, apertura: h ? hora(h.horaApertura) : '', cierre: h ? hora(h.horaCierre) : '' }
  }
  const { register, handleSubmit, control, formState: { errors } } = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: sede?.nombre ?? '',
      direccion: sede?.direccion ?? '',
      dias: DIAS.map((d) => inicial(d.valor)),
    },
  })
  const dias = useWatch({ control, name: 'dias' })
  const guardar = useMutation({
    mutationFn: async ({ nombre, direccion, dias: semana }: Salida) => {
      const datos = { nombre, direccion }
      const guardada = sede ? await api.guardarSede(sede.id, datos) : await api.crearSede(datos)
      const horarios: Horario[] = DIAS.flatMap((d, i) => semana[i].atiende
        ? [{ diaSemana: d.valor, horaApertura: semana[i].apertura, horaCierre: semana[i].cierre }] : [])
      return api.guardarHorarios(guardada.id, horarios)
    },
    onSuccess: async () => {
      await consultas.invalidateQueries({ queryKey: ['sedes'], refetchType: 'none' })
      navegar('/admin/sedes')
    },
    // Si la sede se creó pero el horario falló, se refresca la lista para no duplicarla al reintentar.
    onError: () => consultas.invalidateQueries({ queryKey: ['sedes'] }),
  })

  return (
    <>
      <Encabezado titulo={sede ? 'Editar sede' : 'Nueva sede'} volver="/admin/sedes" />
      <Tarjeta>
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((datos) => guardar.mutate(datos))}>
          <Campo etiqueta="Nombre" requerido error={errors.nombre?.message} {...register('nombre')} />
          <Campo etiqueta="Dirección" requerido error={errors.direccion?.message} {...register('direccion')} />
          <fieldset className="grid gap-2">
            <legend className="mb-1 font-medium">Días y horario de atención</legend>
            <p className="text-sm text-slate-600">Marca solo los días en que la sede atiende. Los demás no se ofrecerán al agendar.</p>
            {DIAS.map(({ valor, largo }, i) => {
              const atiende = dias[i]?.atiende
              const error = errors.dias?.[i]
              return (
                <div key={valor} className="grid items-start gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[9rem_1fr_1fr]">
                  <Casilla {...register(`dias.${i}.atiende`)}>{largo}</Casilla>
                  {atiende && <>
                    <Campo etiqueta={`Abre (${largo.toLowerCase()})`} type="time" error={error?.apertura?.message} {...register(`dias.${i}.apertura`)} />
                    <Campo etiqueta={`Cierra (${largo.toLowerCase()})`} type="time" error={error?.cierre?.message} {...register(`dias.${i}.cierre`)} />
                  </>}
                </div>
              )
            })}
          </fieldset>
          {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
          <Boton type="submit" disabled={guardar.isPending}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Boton>
        </form>
      </Tarjeta>
    </>
  )
}
