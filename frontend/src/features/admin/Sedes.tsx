import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import type { LucideIcon } from 'lucide-react'
import { CalendarDays, CalendarOff, Clock, Info, MapPin, Pencil, Plus, Power, Store, Trash2, UserPlus, Users } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Asignacion, DiaSemana, Sede, Trabajador } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, Campo, Cargando, Chip, Encabezado, EstadoVacio, FalloCarga, Seleccion, Tabla, Tarjeta } from '../../components/ui'
import { DIAS, fecha, hoy, hora } from '../../lib/formato'
import { campos } from '../../lib/validacion'

/** HU-4: sedes con su horario, trabajadores, en qué sede está cada uno cada día y ausencias. */
export function Sedes() {
  const sedes = useQuery({ queryKey: ['sedes', 'todas'], queryFn: () => api.sedes(true) })
  const trabajadores = useQuery({ queryKey: ['trabajadores'], queryFn: api.trabajadores })
  const asignaciones = useQuery({ queryKey: ['asignaciones'], queryFn: api.asignaciones })
  const fallo = sedes.error ?? trabajadores.error ?? asignaciones.error
  const reintentar = () => { void sedes.refetch(); void trabajadores.refetch(); void asignaciones.refetch() }

  return (
    <>
      <Encabezado titulo="Sedes y trabajadores">
        <BotonEnlace to="/admin/sedes/nueva" icono={Plus}><span className="sr-only">+ </span>Sede</BotonEnlace>
      </Encabezado>
      {fallo ? <FalloCarga mensaje={mensajeDe(fallo)} reintentar={reintentar} />
        : !sedes.data || !trabajadores.data || !asignaciones.data ? <Cargando />
          : (
            <div className="grid gap-8">
              <ListaSedes sedes={sedes.data} />
              <Trabajadores trabajadores={trabajadores.data} />
              <Matriz sedes={sedes.data} trabajadores={trabajadores.data} asignaciones={asignaciones.data} />
              <Ausencias trabajadores={trabajadores.data} />
              <p className="flex items-start gap-2 rounded-control border border-borde bg-superficie px-4 py-3 text-sm text-tinta-suave">
                <Info aria-hidden="true" className="mt-px size-5 shrink-0 text-info-600" />
                <span>Cada trabajador está en una sola sede por día y solo en sedes que atienden ese día. La agenda en línea
                ofrece tantas citas a la vez como trabajadores haya en la sede.</span>
              </p>
            </div>
          )}
    </>
  )
}

function Seccion({ titulo, icono: Icono, children, accion }: { titulo: string; icono: LucideIcon; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="grid gap-3" aria-label={titulo}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex min-w-0 flex-1 items-center gap-2 text-lg font-bold text-tinta">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-primario-50 text-primario-700">
            <Icono aria-hidden="true" className="size-4.5" />
          </span>
          {titulo}
        </h2>
        {accion}
      </div>
      {children}
    </section>
  )
}

function ListaSedes({ sedes }: { sedes: Sede[] }) {
  if (sedes.length === 0) {
    return (
      <Seccion titulo="Sedes" icono={Store}>
        <EstadoVacio icono={Store} titulo="Aún no hay sedes.">Crea la primera para poder agendar citas.</EstadoVacio>
      </Seccion>
    )
  }
  return (
    <Seccion titulo="Sedes" icono={Store}>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{sedes.map((s) => <FilaSede key={s.id} sede={s} />)}</div>
    </Seccion>
  )
}

function FilaSede({ sede: s }: { sede: Sede }) {
  const consultas = useQueryClient()
  const cambiar = useMutation({
    mutationFn: () => api.cambiarEstadoSede(s.id, !s.activa),
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['sedes'] }),
  })
  return (
    <Tarjeta className={`flex flex-col gap-3 ${s.activa ? '' : 'bg-fondo'}`}>
      <div className="flex flex-wrap items-start gap-2">
        <h3 className="min-w-0 flex-1 text-lg font-bold wrap-break-word text-tinta">{s.nombre}</h3>
        <Chip tono={s.activa ? 'exito' : 'neutro'}>{s.activa ? 'Activa' : 'Inactiva'}</Chip>
      </div>
      <p className="flex items-start gap-1.5 text-sm text-tinta-suave">
        <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span className="min-w-0 wrap-break-word">{s.direccion}</span>
      </p>
      {s.horarios.length === 0 ? <p><Chip tono="alerta">Horario pendiente</Chip></p> : (
        <ul className="grid gap-1 rounded-control border border-borde bg-fondo p-3 text-sm tabular-nums">
          {s.horarios.map((h) => (
            <li key={h.diaSemana} className="flex items-center gap-2">
              <Clock aria-hidden="true" className="size-3.5 shrink-0 text-tinta-suave" />
              <span className="w-9 font-semibold text-tinta">{DIAS[h.diaSemana - 1].corto}</span>
              <span className="text-tinta-suave">{hora(h.horaApertura)}–{hora(h.horaCierre)}</span>
            </li>
          ))}
        </ul>
      )}
      {cambiar.isError && <Aviso tono="error">{mensajeDe(cambiar.error)}</Aviso>}
      <div className="mt-auto flex flex-wrap gap-2 border-t border-borde pt-3">
        <BotonEnlace variante="secundario" icono={Pencil} to={`/admin/sedes/${s.id}`}>Editar</BotonEnlace>
        <Boton variante={s.activa ? 'fantasma' : 'secundario'} icono={Power} cargando={cambiar.isPending} onClick={() => cambiar.mutate()}>
          {s.activa ? 'Desactivar' : 'Activar'}
        </Boton>
      </div>
    </Tarjeta>
  )
}

const esquemaTrabajador = z.object({
  nombre: campos.textoObligatorio('Escribe el nombre', 120),
  email: campos.email,
  passwordInicial: z.string().refine((p) => p === '' || p.length >= 8, 'Usa al menos 8 caracteres')
    .transform((p) => p || null),
})

function Trabajadores({ trabajadores }: { trabajadores: Trabajador[] }) {
  const [creando, setCreando] = useState(false)
  return (
    <Seccion
      titulo="Trabajadores" icono={Users}
      accion={!creando && (
        <Boton variante="secundario" icono={UserPlus} onClick={() => setCreando(true)}><span className="sr-only">+ </span>Trabajador</Boton>
      )}
    >
      {creando && <NuevoTrabajador cerrar={() => setCreando(false)} />}
      {trabajadores.length === 0 && !creando
        ? <EstadoVacio icono={Users} titulo="Aún no hay trabajadores.">Sin trabajadores asignados no se pueden agendar citas.</EstadoVacio>
        : <ul className="grid gap-3 md:grid-cols-2">{trabajadores.map((t) => <FilaTrabajador key={t.id} trabajador={t} />)}</ul>}
    </Seccion>
  )
}

function FilaTrabajador({ trabajador: t }: { trabajador: Trabajador }) {
  const consultas = useQueryClient()
  const cambiar = useMutation({
    mutationFn: () => api.cambiarEstadoTrabajador(t.id, !t.activo),
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['trabajadores'] }),
  })
  return (
    <li className="min-w-0">
      <Tarjeta className={`flex h-full flex-col gap-3 sm:flex-row sm:items-center ${t.activo ? '' : 'bg-fondo'}`}>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-pildora bg-secundario-100 font-titulo font-bold text-secundario-800">
            {t.nombre.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold wrap-break-word text-tinta">{t.nombre}</p>
            <p className="text-sm wrap-break-word text-tinta-suave">{t.email}</p>
            {(t.esAdmin || !t.activo) && (
              <div className="mt-1 flex flex-wrap gap-1">
                {t.esAdmin && <Chip tono="marca">Administrador</Chip>}
                {!t.activo && <Chip tono="neutro">Inactivo</Chip>}
              </div>
            )}
          </div>
        </div>
        <Boton variante={t.activo ? 'fantasma' : 'secundario'} icono={Power} cargando={cambiar.isPending} onClick={() => cambiar.mutate()}
          className="self-start sm:self-center">
          {t.activo ? 'Desactivar' : 'Activar'}
        </Boton>
        {cambiar.isError && <div className="basis-full"><Aviso tono="error">{mensajeDe(cambiar.error)}</Aviso></div>}
      </Tarjeta>
    </li>
  )
}

function NuevoTrabajador({ cerrar }: { cerrar: () => void }) {
  const consultas = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof esquemaTrabajador>, unknown, z.output<typeof esquemaTrabajador>>({
    resolver: zodResolver(esquemaTrabajador),
    defaultValues: { nombre: '', email: '', passwordInicial: '' },
  })
  const crear = useMutation({
    mutationFn: api.crearTrabajador,
    onSuccess: async () => {
      await consultas.invalidateQueries({ queryKey: ['trabajadores'] })
      cerrar()
    },
  })
  return (
    <Tarjeta className="max-w-xl border-primario-200">
      <form noValidate className="grid gap-3" onSubmit={handleSubmit((datos) => crear.mutate(datos))}>
        <Campo etiqueta="Nombre" requerido error={errors.nombre?.message} {...register('nombre')} />
        <Campo etiqueta="Correo" type="email" autoComplete="off" requerido error={errors.email?.message} {...register('email')} />
        <Campo
          etiqueta="Contraseña inicial" type="password" autoComplete="new-password" error={errors.passwordInicial?.message}
          ayuda="Para ingresar por primera vez; luego la puede cambiar con «Olvidé mi contraseña». Si el correo es de un administrador, déjala vacía."
          {...register('passwordInicial')}
        />
        {crear.isError && <Aviso tono="error">{mensajeDe(crear.error)}</Aviso>}
        <div className="flex flex-wrap gap-2">
          <Boton type="submit" icono={UserPlus} cargando={crear.isPending}>{crear.isPending ? 'Guardando…' : 'Guardar trabajador'}</Boton>
          <Boton variante="fantasma" onClick={cerrar}>Cancelar</Boton>
        </div>
      </form>
    </Tarjeta>
  )
}

/** Matriz día × trabajador: cada celda elige la sede de ese día o "Descansa". Se guarda al cambiar. */
function Matriz({ sedes, trabajadores, asignaciones }: { sedes: Sede[]; trabajadores: Trabajador[]; asignaciones: Asignacion[] }) {
  const consultas = useQueryClient()
  const activas = sedes.filter((s) => s.activa)
  const activos = trabajadores.filter((t) => t.activo)
  const dias = DIAS.filter((d) => activas.some((s) => s.horarios.some((h) => h.diaSemana === d.valor)))
  const sedeDe = (groomerId: number, dia: DiaSemana) => asignaciones.find((a) => a.groomerId === groomerId && a.diaSemana === dia)?.sedeId
  const guardar = useMutation({
    mutationFn: ({ groomerId, dia, sedeId }: { groomerId: number; dia: DiaSemana; sedeId: number | null }) => {
      const semana = asignaciones.filter((a) => a.groomerId === groomerId && a.diaSemana !== dia)
        .map(({ diaSemana, sedeId: s }) => ({ diaSemana, sedeId: s }))
      return api.guardarSemana(groomerId, sedeId === null ? semana : [...semana, { diaSemana: dia, sedeId }])
    },
    onSettled: () => consultas.invalidateQueries({ queryKey: ['asignaciones'] }),
  })

  if (activos.length === 0 || dias.length === 0) {
    return (
      <Seccion titulo="Asignación semanal" icono={CalendarDays}>
        <Tarjeta className="flex items-start gap-2 text-sm text-tinta-suave">
          <Info aria-hidden="true" className="mt-px size-5 shrink-0 text-info-600" />
          <span>Para asignar, necesitas al menos una sede activa con horario y un trabajador activo.</span>
        </Tarjeta>
      </Seccion>
    )
  }
  return (
    <Seccion titulo="Asignación semanal" icono={CalendarDays}>
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      <Tabla>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10">Día</th>
            {activos.map((t) => <th key={t.id} scope="col" className="min-w-40 normal-case! tracking-normal!">{t.nombre}</th>)}
            <th scope="col" className="min-w-36">Mascotas a la vez</th>
          </tr>
        </thead>
        <tbody>
          {dias.map(({ valor: dia, largo }) => {
            const abiertas = activas.filter((s) => s.horarios.some((h) => h.diaSemana === dia))
            return (
              <tr key={dia}>
                <th scope="row" className="sticky left-0 z-10 bg-superficie text-left font-semibold">{largo}</th>
                {activos.map((t) => {
                  const sedeId = sedeDe(t.id, dia)
                  return (
                    <td key={t.id}>
                      <select
                        aria-label={`${t.nombre}, ${largo.toLowerCase()}`}
                        className={`min-h-11 w-full cursor-pointer rounded-control border px-2 py-2 text-sm transition-colors outline-none
                          hover:border-primario-300 focus:border-primario-600 focus:outline-2 focus:outline-primario-600
                          disabled:cursor-not-allowed disabled:opacity-60
                          ${sedeId ? 'border-primario-200 bg-primario-50 font-medium text-tinta' : 'border-borde bg-superficie text-tinta-suave'}`}
                        value={sedeId ?? ''}
                        disabled={guardar.isPending}
                        onChange={(e) => guardar.mutate({ groomerId: t.id, dia, sedeId: e.target.value ? Number(e.target.value) : null })}
                      >
                        <option value="">Descansa</option>
                        {abiertas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                      </select>
                    </td>
                  )
                })}
                <td className="tabular-nums">
                  <ul className="grid gap-1">
                    {abiertas.map((s) => {
                      const n = asignaciones.filter((a) => a.diaSemana === dia && a.sedeId === s.id && activos.some((t) => t.id === a.groomerId)).length
                      return (
                        <li key={s.id} className="flex items-center justify-between gap-2 whitespace-nowrap">
                          <span className="text-tinta-suave">{s.nombre}:</span>
                          <span className={`min-w-7 rounded-pildora border px-2 text-center text-xs font-semibold ${n === 0
                            ? 'border-error-200 bg-error-100 text-error-800' : 'border-exito-200 bg-exito-100 text-exito-800'}`}>{n}</span>
                        </li>
                      )
                    })}
                  </ul>
                </td>
              </tr>
            )
          })}
        </tbody>
      </Tabla>
    </Seccion>
  )
}

function Ausencias({ trabajadores }: { trabajadores: Trabajador[] }) {
  const consultas = useQueryClient()
  const { data, error, refetch } = useQuery({ queryKey: ['ausencias'], queryFn: api.ausencias })
  const [groomerId, setGroomerId] = useState('')
  const [dia, setDia] = useState('')
  const registrar = useMutation({
    mutationFn: () => api.registrarAusencia(Number(groomerId), dia),
    onSuccess: async () => {
      setDia('')
      await consultas.invalidateQueries({ queryKey: ['ausencias'] })
    },
  })
  const eliminar = useMutation({
    mutationFn: api.eliminarAusencia,
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['ausencias'] }),
  })
  const activos = trabajadores.filter((t) => t.activo)

  return (
    <Seccion titulo="Ausencias" icono={CalendarOff}>
      <Tarjeta>
        <form
          noValidate
          className="grid items-end gap-3 md:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => { e.preventDefault(); if (groomerId && dia) registrar.mutate() }}
        >
          <Seleccion etiqueta="Trabajador" value={groomerId} onChange={(e) => setGroomerId(e.target.value)}>
            <option value="">Elige…</option>
            {activos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </Seleccion>
          <Campo etiqueta="Fecha" type="date" min={hoy()} value={dia} onChange={(e) => setDia(e.target.value)} />
          <Boton type="submit" icono={CalendarOff} disabled={!groomerId || !dia} cargando={registrar.isPending}>Registrar ausencia</Boton>
        </form>
        <p className="mt-3 text-sm text-tinta-suave">Ese día la capacidad de su sede baja en 1. No se guarda el motivo.</p>
        {registrar.isError && <div className="mt-2"><Aviso tono="error">{mensajeDe(registrar.error)}</Aviso></div>}
      </Tarjeta>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length === 0 ? <p className="rounded-control border border-dashed border-borde px-4 py-3 text-sm text-tinta-suave">No hay ausencias registradas desde hoy.</p>
            : (
              <Tarjeta className="p-0!">
                <ul className="divide-y divide-borde">
                  {data.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-4 py-2">
                      <span className="hidden size-9 shrink-0 items-center justify-center rounded-control bg-alerta-100 text-alerta-800 sm:flex">
                        <CalendarOff aria-hidden="true" className="size-4.5" />
                      </span>
                      <p className="min-w-0 flex-1">
                        <span className="block font-medium wrap-break-word text-tinta">{a.groomerNombre}</span>
                        <span className="sr-only"> · </span>
                        <span className="block text-sm whitespace-nowrap text-tinta-suave tabular-nums">{fecha(a.fecha)}</span>
                      </p>
                      <Boton variante="peligro" icono={Trash2} disabled={eliminar.isPending} onClick={() => eliminar.mutate(a.id)}>Quitar</Boton>
                    </li>
                  ))}
                </ul>
              </Tarjeta>
            )}
      {eliminar.isError && <Aviso tono="error">{mensajeDe(eliminar.error)}</Aviso>}
    </Seccion>
  )
}
