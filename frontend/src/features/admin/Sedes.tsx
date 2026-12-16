import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import type { LucideIcon } from 'lucide-react'
import { CalendarDays, CalendarOff, Clock, Info, MapPin, Pencil, Plus, Power, Store, Trash2, UserPlus, Users } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Asignacion, DiaSemana, Sede, TramoDia, Trabajador } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, Campo, Cargando, Chip, Encabezado, EstadoVacio, FalloCarga, Seleccion, Tabla, Tarjeta } from '../../components/ui'
import { DIAS, fecha, hoy, hora, horaDe } from '../../lib/formato'
import { presentes } from './capacidad'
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
                <span>Un trabajador puede repartir el día entre sedes y solo va a las que atienden ese día. La agenda en línea
                ofrece tantas citas a la vez como trabajadores haya en la sede a esa hora.</span>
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

/** Tramos de un trabajador en un día, en orden. */
const tramosDe = (asignaciones: Asignacion[], groomerId: number, dia: DiaSemana) =>
  asignaciones.filter((a) => a.groomerId === groomerId && a.diaSemana === dia)
    .sort((a, b) => (a.horaInicio ?? '').localeCompare(b.horaInicio ?? ''))

/**
 * Matriz día × trabajador. Cada celda elige la sede para todo el día (o "Descansa") y se guarda al cambiar; con
 * «Por horas» se reparte el día en tramos, por ejemplo mañana en una sede y tarde en otra.
 */
function Matriz({ sedes, trabajadores, asignaciones }: { sedes: Sede[]; trabajadores: Trabajador[]; asignaciones: Asignacion[] }) {
  const consultas = useQueryClient()
  const activas = sedes.filter((s) => s.activa)
  const activos = trabajadores.filter((t) => t.activo)
  const dias = DIAS.filter((d) => activas.some((s) => s.horarios.some((h) => h.diaSemana === d.valor)))
  const [editando, setEditando] = useState<{ groomerId: number; dia: DiaSemana } | null>(null)
  const guardar = useMutation({
    mutationFn: ({ groomerId, dia, tramos }: { groomerId: number; dia: DiaSemana; tramos: Omit<TramoDia, 'diaSemana'>[] }) => {
      const resto = asignaciones.filter((a) => a.groomerId === groomerId && a.diaSemana !== dia)
        .map(({ diaSemana, sedeId, horaInicio, horaFin }) => ({ diaSemana, sedeId, horaInicio, horaFin }))
      return api.guardarSemana(groomerId, [...resto, ...tramos.map((t) => ({ diaSemana: dia, ...t }))])
    },
    onSuccess: () => setEditando(null),
    onSettled: () => consultas.invalidateQueries({ queryKey: ['asignaciones'] }),
  })
  const abrirEditor = (groomerId: number, dia: DiaSemana) => { guardar.reset(); setEditando({ groomerId, dia }) }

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
  const enEdicion = editando && activos.find((t) => t.id === editando.groomerId)
  return (
    <Seccion titulo="Asignación semanal" icono={CalendarDays}>
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      {editando && enEdicion && (
        <EditorTramos
          key={`${editando.groomerId}-${editando.dia}`}
          titulo={`${enEdicion.nombre}, ${DIAS[editando.dia - 1].largo.toLowerCase()}`}
          sedes={activas} dia={editando.dia}
          actuales={tramosDe(asignaciones, editando.groomerId, editando.dia)}
          guardando={guardar.isPending}
          guardar={(tramos) => guardar.mutate({ ...editando, tramos })}
          cerrar={() => setEditando(null)}
        />
      )}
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
                  const tramos = tramosDe(asignaciones, t.id, dia)
                  const porHoras = tramos.length > 1 || tramos.some((a) => a.horaInicio)
                  const sedeId = tramos[0]?.sedeId
                  const celda = `${t.nombre}, ${largo.toLowerCase()}`
                  return (
                    <td key={t.id}>
                      {porHoras ? (
                        <ul className="mb-1 grid gap-1 rounded-control border border-primario-200 bg-primario-50 px-2 py-2 text-sm">
                          {tramos.map((a) => (
                            <li key={`${a.sedeId}-${a.horaInicio}`}>
                              <span className="block font-medium text-tinta">{sedes.find((s) => s.id === a.sedeId)?.nombre}</span>
                              <span className="block text-tinta-suave tabular-nums">{hora(a.horaInicio!)}–{hora(a.horaFin!)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <select
                          aria-label={celda}
                          className={`min-h-11 w-full cursor-pointer rounded-control border px-2 py-2 text-sm transition-colors outline-none
                            hover:border-primario-300 focus:border-primario-600 focus:outline-2 focus:outline-primario-600
                            disabled:cursor-not-allowed disabled:opacity-60
                            ${sedeId ? 'border-primario-200 bg-primario-50 font-medium text-tinta' : 'border-borde bg-superficie text-tinta-suave'}`}
                          value={sedeId ?? ''}
                          disabled={guardar.isPending}
                          onChange={(e) => guardar.mutate({
                            groomerId: t.id, dia,
                            tramos: e.target.value ? [{ sedeId: Number(e.target.value), horaInicio: null, horaFin: null }] : [],
                          })}
                        >
                          <option value="">Descansa</option>
                          {abiertas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                        </select>
                      )}
                      <button
                        type="button" aria-label={`Por horas: ${celda}`} onClick={() => abrirEditor(t.id, dia)}
                        className="min-h-9 cursor-pointer text-sm font-semibold text-primario-700 hover:underline
                          focus-visible:outline-2 focus-visible:outline-primario-600"
                      >
                        {porHoras ? 'Editar horas' : 'Por horas'}
                      </button>
                    </td>
                  )
                })}
                <td className="tabular-nums">
                  <ul className="grid gap-1">
                    {abiertas.map((s) => {
                      const { minimo, maximo } = presentes(s, dia,
                        asignaciones.filter((a) => activos.some((t) => t.id === a.groomerId)))
                      return (
                        <li key={s.id} className="flex items-center justify-between gap-2 whitespace-nowrap">
                          <span className="text-tinta-suave">{s.nombre}:</span>
                          <span className={`min-w-7 rounded-pildora border px-2 text-center text-xs font-semibold ${minimo === 0
                            ? 'border-error-200 bg-error-100 text-error-800' : 'border-exito-200 bg-exito-100 text-exito-800'}`}>
                            {minimo === maximo ? minimo : `${minimo}–${maximo}`}
                          </span>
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

interface FilaTramo { id: number; sedeId: string; desde: string; hasta: string }

/** Los tramos de un trabajador en un día. No propone horas: las escribe quien administra. */
function EditorTramos({ titulo, sedes, dia, actuales, guardando, guardar, cerrar }: {
  titulo: string; sedes: Sede[]; dia: DiaSemana; actuales: Asignacion[]; guardando: boolean
  guardar: (tramos: Omit<TramoDia, 'diaSemana'>[]) => void; cerrar: () => void
}) {
  const abiertas = sedes.flatMap((s) => {
    const horario = s.horarios.find((h) => h.diaSemana === dia)
    return horario ? [{ ...s, horario }] : []
  })
  const [filas, setFilas] = useState<FilaTramo[]>(() => actuales.length === 0
    ? [{ id: 0, sedeId: '', desde: '', hasta: '' }]
    : actuales.map((a, id) => ({
      id, sedeId: String(a.sedeId), desde: a.horaInicio ? hora(a.horaInicio) : '', hasta: a.horaFin ? hora(a.horaFin) : '',
    })))
  const [error, setError] = useState('')
  const cambiar = (id: number, cambio: Partial<FilaTramo>) => {
    setError('')
    setFilas(filas.map((f) => (f.id === id ? { ...f, ...cambio } : f)))
  }
  const enviar = () => {
    if (filas.some((f) => !f.sedeId)) return setError('Elige la sede de cada tramo.')
    // Con un solo tramo se pueden dejar las horas en blanco: es todo el horario de la sede.
    const todoElDia = filas.length === 1 && !filas[0].desde && !filas[0].hasta
    if (!todoElDia && filas.some((f) => !f.desde || !f.hasta || f.desde >= f.hasta)) {
      return setError('Escribe las dos horas de cada tramo, con el fin después del inicio.')
    }
    guardar(filas.map((f) => ({ sedeId: Number(f.sedeId), horaInicio: f.desde || null, horaFin: f.hasta || null })))
  }

  return (
    <Tarjeta className="max-w-3xl border-primario-200">
      <form noValidate aria-label={titulo} className="grid gap-3" onSubmit={(e) => { e.preventDefault(); enviar() }}>
        <h3 className="font-bold text-tinta">{titulo}</h3>
        <p className="text-sm text-tinta-suave">
          {abiertas.map((s) => `${s.nombre} atiende de ${hora(s.horario.horaApertura)} a ${hora(s.horario.horaCierre)}`).join('; ')}.
          {' '}Sin tramos, descansa.
        </p>
        {filas.map((f, i) => (
          <fieldset key={f.id} className="grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
            <legend className="sr-only">Tramo {i + 1}</legend>
            <Seleccion etiqueta="Sede" autoFocus={i === 0} value={f.sedeId} onChange={(e) => cambiar(f.id, { sedeId: e.target.value })}>
              <option value="">Elige…</option>
              {abiertas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </Seleccion>
            <Campo etiqueta="Desde" type="time" value={f.desde} onChange={(e) => cambiar(f.id, { desde: e.target.value })} />
            <Campo etiqueta="Hasta" type="time" value={f.hasta} onChange={(e) => cambiar(f.id, { hasta: e.target.value })} />
            <Boton variante="fantasma" icono={Trash2} onClick={() => { setError(''); setFilas(filas.filter((x) => x.id !== f.id)) }}>
              Quitar
            </Boton>
          </fieldset>
        ))}
        <div>
          <Boton variante="secundario" icono={Plus}
            onClick={() => setFilas([...filas, { id: Math.max(-1, ...filas.map((f) => f.id)) + 1, sedeId: '', desde: '', hasta: '' }])}>
            Añadir tramo
          </Boton>
        </div>
        {error && <Aviso tono="error">{error}</Aviso>}
        <div className="flex flex-wrap gap-2 border-t border-borde pt-3">
          <Boton type="submit" cargando={guardando}>Guardar tramos</Boton>
          <Boton variante="fantasma" onClick={cerrar}>Cancelar</Boton>
        </div>
      </form>
    </Tarjeta>
  )
}

function Ausencias({ trabajadores }: { trabajadores: Trabajador[] }) {
  const consultas = useQueryClient()
  const { data, error, refetch } = useQuery({ queryKey: ['ausencias'], queryFn: api.ausencias })
  const vacia = { groomerId: '', desde: '', hasta: '', horaInicio: '', horaFin: '' }
  const [f, setF] = useState(vacia)
  const [invalida, setInvalida] = useState('')
  /** Fechas de la última ausencia registrada, para mostrar las citas que dejó sin cupo. */
  const [revisada, setRevisada] = useState<{ desde: string; hasta: string } | null>(null)
  const cambiar = (cambio: Partial<typeof vacia>) => { setInvalida(''); setF({ ...f, ...cambio }) }
  const registrar = useMutation({
    mutationFn: () => api.registrarAusencia({
      groomerId: Number(f.groomerId), desde: f.desde, hasta: f.hasta || null,
      horaInicio: f.horaInicio || null, horaFin: f.horaFin || null,
    }),
    onSuccess: async (a) => {
      setF({ ...vacia, groomerId: f.groomerId })
      setRevisada({ desde: a.desde, hasta: a.hasta })
      await Promise.all([
        consultas.invalidateQueries({ queryKey: ['ausencias'] }),
        consultas.invalidateQueries({ queryKey: ['sin-cupo'] }),
      ])
    },
  })
  const eliminar = useMutation({
    mutationFn: api.eliminarAusencia,
    onSuccess: () => Promise.all([
      consultas.invalidateQueries({ queryKey: ['ausencias'] }),
      consultas.invalidateQueries({ queryKey: ['sin-cupo'] }),
    ]),
  })
  const enviar = () => {
    if (!f.groomerId || !f.desde) return
    if (f.hasta && f.hasta < f.desde) return setInvalida('La fecha final no puede ser anterior a la inicial.')
    if ((f.horaInicio || f.horaFin) && !(f.horaInicio && f.horaFin && f.horaInicio < f.horaFin)) {
      return setInvalida('Escribe las dos horas, con el fin después del inicio.')
    }
    registrar.mutate()
  }
  const activos = trabajadores.filter((t) => t.activo)

  return (
    <Seccion titulo="Ausencias" icono={CalendarOff}>
      <Tarjeta>
        <form noValidate className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); enviar() }}>
          <Seleccion etiqueta="Trabajador" value={f.groomerId} onChange={(e) => cambiar({ groomerId: e.target.value })}>
            <option value="">Elige…</option>
            {activos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </Seleccion>
          <Campo etiqueta="Desde" type="date" min={hoy()} value={f.desde} onChange={(e) => cambiar({ desde: e.target.value })} />
          <Campo etiqueta="Hasta (opcional)" type="date" min={f.desde || hoy()} value={f.hasta}
            onChange={(e) => cambiar({ hasta: e.target.value })} />
          <Campo etiqueta="Hora inicial (opcional)" type="time" value={f.horaInicio} onChange={(e) => cambiar({ horaInicio: e.target.value })} />
          <Campo etiqueta="Hora final (opcional)" type="time" value={f.horaFin} onChange={(e) => cambiar({ horaFin: e.target.value })} />
          <Boton type="submit" icono={CalendarOff} disabled={!f.groomerId || !f.desde} cargando={registrar.isPending}
            className="sm:col-span-2 sm:justify-self-start lg:col-span-5">
            Registrar ausencia
          </Boton>
        </form>
        <p className="mt-3 text-sm text-tinta-suave">
          Sin «Hasta» es un solo día. Sin horas, días completos; con horas, ese tramo de cada día. No se guarda el motivo.
        </p>
        {invalida && <div className="mt-2"><Aviso tono="error">{invalida}</Aviso></div>}
        {registrar.isError && <div className="mt-2"><Aviso tono="error">{mensajeDe(registrar.error)}</Aviso></div>}
      </Tarjeta>
      {revisada && <CitasSinCupo {...revisada} />}
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length === 0 ? <p className="rounded-control border border-dashed border-borde px-4 py-3 text-sm text-tinta-suave">No hay ausencias registradas desde hoy.</p>
            : (
              <Tarjeta relleno={false}>
                <ul className="divide-y divide-borde">
                  {data.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-4 py-2">
                      <span className="hidden size-9 shrink-0 items-center justify-center rounded-control bg-alerta-100 text-alerta-800 sm:flex">
                        <CalendarOff aria-hidden="true" className="size-4.5" />
                      </span>
                      <p className="min-w-0 flex-1">
                        <span className="block font-medium wrap-break-word text-tinta">{a.groomerNombre}</span>
                        <span className="sr-only"> · </span>
                        <span className="block text-sm text-tinta-suave tabular-nums">
                          {a.desde === a.hasta ? fecha(a.desde) : `${fecha(a.desde)} al ${fecha(a.hasta)}`}
                          {a.horaInicio && a.horaFin ? ` · ${hora(a.horaInicio)}–${hora(a.horaFin)}` : ' · todo el día'}
                        </span>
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

/** Citas confirmadas para las que ya no alcanzan los trabajadores: hay que reprogramarlas o avisar al cliente. */
function CitasSinCupo({ desde, hasta }: { desde: string; hasta: string }) {
  const { data, error, refetch } = useQuery({
    queryKey: ['sin-cupo', desde, hasta], queryFn: () => api.citasSinCupo(desde, hasta),
  })
  if (error) return <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
  if (!data) return <Cargando />
  if (data.length === 0) return <Aviso tono="exito">Ninguna cita quedó sin cupo en esas fechas.</Aviso>
  return (
    <Aviso tono="alerta">
      <p className="font-semibold">Citas sin cupo: {data.length}. Siguen confirmadas; reprográmalas o avisa al cliente.</p>
      <ul className="mt-2 grid gap-1">
        {data.map((c) => (
          <li key={c.id}>
            <Link to={`/agenda/citas/${c.id}`} className="font-semibold underline">{c.codigo}</Link>
            {` · ${fecha(hoy(new Date(c.inicio)))}, ${horaDe(c.inicio)} · ${c.sede.nombre} · ${c.mascota.nombre} (${c.cliente.nombre}, ${c.cliente.telefono})`}
          </li>
        ))}
      </ul>
    </Aviso>
  )
}
