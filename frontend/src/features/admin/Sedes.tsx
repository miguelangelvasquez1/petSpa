import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Asignacion, DiaSemana, Sede, Trabajador } from '../../api/tipos'
import { Aviso, Boton, BotonEnlace, Campo, Cargando, Chip, Encabezado, FalloCarga, Seleccion, Tarjeta } from '../../components/ui'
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
      <Encabezado titulo="Sedes y trabajadores"><BotonEnlace to="/admin/sedes/nueva">+ Sede</BotonEnlace></Encabezado>
      {fallo ? <FalloCarga mensaje={mensajeDe(fallo)} reintentar={reintentar} />
        : !sedes.data || !trabajadores.data || !asignaciones.data ? <Cargando />
          : (
            <div className="grid gap-6">
              <ListaSedes sedes={sedes.data} />
              <Trabajadores trabajadores={trabajadores.data} />
              <Matriz sedes={sedes.data} trabajadores={trabajadores.data} asignaciones={asignaciones.data} />
              <Ausencias trabajadores={trabajadores.data} />
              <p className="text-sm text-slate-600">
                Cada trabajador está en una sola sede por día y solo en sedes que atienden ese día. La agenda en línea
                ofrece tantas citas a la vez como trabajadores haya en la sede.
              </p>
            </div>
          )}
    </>
  )
}

function Seccion({ titulo, children, accion }: { titulo: string; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="grid gap-3" aria-label={titulo}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-lg font-semibold">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  )
}

function ListaSedes({ sedes }: { sedes: Sede[] }) {
  if (sedes.length === 0) {
    return (
      <Seccion titulo="Sedes">
        <Tarjeta className="py-8 text-center text-slate-600">Aún no hay sedes. Crea la primera para poder agendar citas.</Tarjeta>
      </Seccion>
    )
  }
  return <Seccion titulo="Sedes">{sedes.map((s) => <FilaSede key={s.id} sede={s} />)}</Seccion>
}

function FilaSede({ sede: s }: { sede: Sede }) {
  const consultas = useQueryClient()
  const cambiar = useMutation({
    mutationFn: () => api.cambiarEstadoSede(s.id, !s.activa),
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['sedes'] }),
  })
  return (
    <Tarjeta className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 flex-1 font-semibold break-words">{s.nombre}</h3>
        <Chip tono={s.activa ? 'exito' : 'neutro'}>{s.activa ? 'Activa' : 'Inactiva'}</Chip>
      </div>
      <p className="text-sm text-slate-600">{s.direccion}</p>
      {s.horarios.length === 0 ? <p><Chip tono="alerta">Horario pendiente</Chip></p> : (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
          {s.horarios.map((h) => (
            <li key={h.diaSemana}>{DIAS[h.diaSemana - 1].corto} {hora(h.horaApertura)}–{hora(h.horaCierre)}</li>
          ))}
        </ul>
      )}
      {cambiar.isError && <Aviso tono="error">{mensajeDe(cambiar.error)}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <BotonEnlace variante="secundario" to={`/admin/sedes/${s.id}`}>Editar</BotonEnlace>
        <Boton variante="secundario" disabled={cambiar.isPending} onClick={() => cambiar.mutate()}>{s.activa ? 'Desactivar' : 'Activar'}</Boton>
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
    <Seccion titulo="Trabajadores" accion={!creando && <Boton variante="secundario" onClick={() => setCreando(true)}>+ Trabajador</Boton>}>
      {creando && <NuevoTrabajador cerrar={() => setCreando(false)} />}
      {trabajadores.length === 0 && !creando
        ? <Tarjeta className="py-8 text-center text-slate-600">Aún no hay trabajadores. Sin trabajadores asignados no se pueden agendar citas.</Tarjeta>
        : <ul className="grid gap-2">{trabajadores.map((t) => <FilaTrabajador key={t.id} trabajador={t} />)}</ul>}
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
    <li>
      <Tarjeta className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{t.nombre}</p>
          <p className="text-sm break-all text-slate-600">{t.email}</p>
        </div>
        {t.esAdmin && <Chip tono="neutro">Administrador</Chip>}
        {!t.activo && <Chip tono="neutro">Inactivo</Chip>}
        <Boton variante="secundario" disabled={cambiar.isPending} onClick={() => cambiar.mutate()}>{t.activo ? 'Desactivar' : 'Activar'}</Boton>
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
    <Tarjeta>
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
          <Boton type="submit" disabled={crear.isPending}>{crear.isPending ? 'Guardando…' : 'Guardar trabajador'}</Boton>
          <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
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
      <Seccion titulo="Asignación semanal">
        <Tarjeta className="text-sm text-slate-600">
          Para asignar, necesitas al menos una sede activa con horario y un trabajador activo.
        </Tarjeta>
      </Seccion>
    )
  }
  return (
    <Seccion titulo="Asignación semanal">
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      <Tarjeta className="overflow-x-auto p-0">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left">
              <th scope="col" className="p-3">Día</th>
              {activos.map((t) => <th key={t.id} scope="col" className="p-3">{t.nombre}</th>)}
              <th scope="col" className="p-3">Mascotas a la vez</th>
            </tr>
          </thead>
          <tbody>
            {dias.map(({ valor: dia, largo }) => {
              const abiertas = activas.filter((s) => s.horarios.some((h) => h.diaSemana === dia))
              return (
                <tr key={dia} className="border-b border-slate-100 last:border-0">
                  <th scope="row" className="p-3 text-left font-medium">{largo}</th>
                  {activos.map((t) => (
                    <td key={t.id} className="p-2">
                      <select
                        aria-label={`${t.nombre}, ${largo.toLowerCase()}`}
                        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-2 py-2"
                        value={sedeDe(t.id, dia) ?? ''}
                        disabled={guardar.isPending}
                        onChange={(e) => guardar.mutate({ groomerId: t.id, dia, sedeId: e.target.value ? Number(e.target.value) : null })}
                      >
                        <option value="">Descansa</option>
                        {abiertas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                      </select>
                    </td>
                  ))}
                  <td className="p-3 tabular-nums">
                    {abiertas.map((s) => {
                      const n = asignaciones.filter((a) => a.diaSemana === dia && a.sedeId === s.id && activos.some((t) => t.id === a.groomerId)).length
                      return <div key={s.id}>{s.nombre}: <span className={n === 0 ? 'font-semibold text-red-700' : ''}>{n}</span></div>
                    })}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Tarjeta>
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
    <Seccion titulo="Ausencias">
      <Tarjeta>
        <form
          noValidate
          className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => { e.preventDefault(); if (groomerId && dia) registrar.mutate() }}
        >
          <Seleccion etiqueta="Trabajador" value={groomerId} onChange={(e) => setGroomerId(e.target.value)}>
            <option value="">Elige…</option>
            {activos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </Seleccion>
          <Campo etiqueta="Fecha" type="date" min={hoy()} value={dia} onChange={(e) => setDia(e.target.value)} />
          <Boton type="submit" disabled={!groomerId || !dia || registrar.isPending}>Registrar ausencia</Boton>
        </form>
        <p className="mt-2 text-sm text-slate-600">Ese día la capacidad de su sede baja en 1. No se guarda el motivo.</p>
        {registrar.isError && <div className="mt-2"><Aviso tono="error">{mensajeDe(registrar.error)}</Aviso></div>}
      </Tarjeta>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length === 0 ? <p className="text-sm text-slate-600">No hay ausencias registradas desde hoy.</p>
            : (
              <ul className="grid gap-2">
                {data.map((a) => (
                  <li key={a.id}>
                    <Tarjeta className="flex flex-wrap items-center gap-2">
                      <p className="flex-1">{a.groomerNombre} · {fecha(a.fecha)}</p>
                      <Boton variante="peligro" disabled={eliminar.isPending} onClick={() => eliminar.mutate(a.id)}>Quitar</Boton>
                    </Tarjeta>
                  </li>
                ))}
              </ul>
            )}
      {eliminar.isError && <Aviso tono="error">{mensajeDe(eliminar.error)}</Aviso>}
    </Seccion>
  )
}
