import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { CalendarDays, Info, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { Asignacion, Bloque, DatosDias, DiaSemana, Sede, Trabajador } from '../../api/tipos'
import { Aviso, Boton, Campo, Chip, Opcion, Seleccion, Tabla, Tarjeta, TituloSeccion } from '../../components/ui'
import { DIAS, hora } from '../../lib/formato'
import { bloquesDe, presentes } from './capacidad'

const atiende = (sede: Sede, dia: DiaSemana) => sede.horarios.find((h) => h.diaSemana === dia)
const nombreDia = (dia: DiaSemana) => DIAS[dia - 1].largo.toLowerCase()

/**
 * Semana por sede: cada celda lista los tramos con quienes los trabajan. Se edita un día completo (sede, horas y
 * trabajadores) y se puede repetir en otros días.
 */
export function AsignacionSemanal({ sedes, trabajadores, asignaciones }:
  { sedes: Sede[]; trabajadores: Trabajador[]; asignaciones: Asignacion[] }) {
  const consultas = useQueryClient()
  const activas = sedes.filter((s) => s.activa)
  const activos = trabajadores.filter((t) => t.activo)
  const vigentes = asignaciones.filter((a) => activos.some((t) => t.id === a.groomerId))
  const dias = DIAS.filter((d) => activas.some((s) => atiende(s, d.valor))).map((d) => d.valor)
  const [editando, setEditando] = useState<DiaSemana | null>(null)
  const guardar = useMutation({
    mutationFn: (datos: DatosDias) => api.guardarDias(datos),
    onSuccess: () => setEditando(null),
    onSettled: () => consultas.invalidateQueries({ queryKey: ['asignaciones'] }),
  })
  const nombres = (ids: number[]) => activos.filter((t) => ids.includes(t.id)).map((t) => t.nombre)

  return (
    <section className="grid gap-3" aria-label="Asignación semanal">
      <TituloSeccion icono={CalendarDays}>Asignación semanal</TituloSeccion>
      {activos.length === 0 || dias.length === 0 ? (
        <Tarjeta className="flex items-start gap-2 text-sm text-tinta-suave">
          <Info aria-hidden="true" className="mt-px size-5 shrink-0 text-info-600" />
          <span>Para asignar, necesitas al menos una sede activa con horario y un trabajador activo.</span>
        </Tarjeta>
      ) : (
        <>
          {editando && (
            <EditorDia
              key={editando} dia={editando} dias={dias} sedes={activas} trabajadores={activos}
              actuales={bloquesDe(vigentes, editando)}
              guardando={guardar.isPending} fallo={guardar.error ? mensajeDe(guardar.error) : ''}
              guardar={guardar.mutate}
              cerrar={() => setEditando(null)}
            />
          )}
          <Tabla>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10">Día</th>
                {activas.map((s) => <th key={s.id} scope="col" className="min-w-52 normal-case! tracking-normal!">{s.nombre}</th>)}
                <th scope="col" className="min-w-28">Descansan</th>
              </tr>
            </thead>
            <tbody>
              {dias.map((dia) => {
                const bloques = bloquesDe(vigentes, dia)
                const libres = activos.filter((t) => !bloques.some((b) => b.groomerIds.includes(t.id)))
                return (
                  <tr key={dia} className="align-top">
                    <th scope="row" className="sticky left-0 z-10 bg-superficie text-left font-semibold">
                      <span className="block">{DIAS[dia - 1].largo}</span>
                      <Boton variante="fantasma" icono={Pencil} aria-label={`Editar ${nombreDia(dia)}`} className="-ml-4 flex text-sm"
                        onClick={() => { guardar.reset(); setEditando(dia) }}>
                        Editar
                      </Boton>
                    </th>
                    {activas.map((s) => {
                      const horario = atiende(s, dia)
                      if (!horario) return <td key={s.id} className="text-tinta-suave">No atiende</td>
                      const suyos = bloques.filter((b) => b.sedeId === s.id)
                      const { minimo, maximo } = presentes(s, dia, vigentes)
                      return (
                        <td key={s.id}>
                          {suyos.length === 0 ? <Chip tono="alerta">Sin trabajadores</Chip> : (
                            <div className="grid gap-2">
                              <ul className="grid gap-2">
                                {suyos.map((b) => (
                                  <li key={`${b.horaInicio}-${b.horaFin}`}
                                    className="rounded-control border border-primario-200 bg-primario-50 px-3 py-2">
                                    <span className="block font-semibold text-tinta tabular-nums">
                                      {hora(b.horaInicio ?? horario.horaApertura)}–{hora(b.horaFin ?? horario.horaCierre)}
                                    </span>
                                    <span className="block wrap-break-word text-tinta-suave">{nombres(b.groomerIds).join(', ')}</span>
                                  </li>
                                ))}
                              </ul>
                              <p className="flex flex-wrap items-center gap-1 text-xs">
                                <Chip tono="exito">A la vez: {minimo === maximo || minimo === 0 ? maximo : `${minimo}–${maximo}`}</Chip>
                                {minimo === 0 && <Chip tono="error">Hay horas sin nadie</Chip>}
                              </p>
                            </div>
                          )}
                        </td>
                      )
                    })}
                    <td className="text-tinta-suave">{libres.map((t) => t.nombre).join(', ') || '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </Tabla>
        </>
      )}
    </section>
  )
}

interface Fila { id: number; sedeId: string; desde: string; hasta: string; quienes: number[] }

const alternar = <T,>(lista: T[], valor: T) =>
  lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]

/** Los tramos de un día. No propone horas: en blanco es todo el horario de la sede. */
function EditorDia({ dia, dias, sedes, trabajadores, actuales, guardando, fallo, guardar, cerrar }: {
  dia: DiaSemana; dias: DiaSemana[]; sedes: Sede[]; trabajadores: Trabajador[]; actuales: Bloque[]
  guardando: boolean; fallo: string; guardar: (datos: DatosDias) => void; cerrar: () => void
}) {
  const abiertas = sedes.flatMap((s) => {
    const horario = atiende(s, dia)
    return horario ? [{ ...s, horario }] : []
  })
  const nueva = (id: number, quienes: number[]): Fila => ({ id, sedeId: '', desde: '', hasta: '', quienes })
  const [filas, setFilas] = useState<Fila[]>(() => actuales.length === 0
    ? [nueva(0, [])]
    : actuales.map((b, id) => ({
      id, sedeId: String(b.sedeId), desde: b.horaInicio ? hora(b.horaInicio) : '', hasta: b.horaFin ? hora(b.horaFin) : '',
      quienes: b.groomerIds,
    })))
  const [repetir, setRepetir] = useState<DiaSemana[]>([])
  const [error, setError] = useState('')
  const poner = (siguientes: Fila[]) => { setError(''); setFilas(siguientes) }
  const cambiar = (id: number, cambio: Partial<Fila>) => poner(filas.map((f) => (f.id === id ? { ...f, ...cambio } : f)))
  const titulo = `Tramos del ${nombreDia(dia)}`
  const libres = trabajadores.filter((t) => !filas.some((f) => f.quienes.includes(t.id)))

  const enviar = () => {
    if (filas.some((f) => !f.sedeId)) return setError('Elige la sede de cada tramo.')
    if (filas.some((f) => f.quienes.length === 0)) return setError('Marca quién trabaja en cada tramo.')
    if (filas.some((f) => (f.desde || f.hasta) && !(f.desde && f.hasta && f.desde < f.hasta))) {
      return setError('Escribe las dos horas de cada tramo, con el fin después del inicio.')
    }
    guardar({
      diasSemana: [dia, ...repetir],
      tramos: filas.map((f) => ({
        sedeId: Number(f.sedeId), horaInicio: f.desde || null, horaFin: f.hasta || null, groomerIds: f.quienes,
      })),
    })
  }

  return (
    <Tarjeta tono="marca">
      <form noValidate aria-label={titulo} className="grid gap-4" onSubmit={(e) => { e.preventDefault(); enviar() }}>
        <div>
          <h3 className="text-lg font-bold text-tinta">{titulo}</h3>
          <p className="text-sm text-tinta-suave">
            {abiertas.map((s) => `${s.nombre} atiende de ${hora(s.horario.horaApertura)} a ${hora(s.horario.horaCierre)}`).join('; ')}.
            {' '}Sin horas, el tramo es todo el horario de la sede.
          </p>
        </div>
        {filas.map((f, i) => (
          <fieldset key={f.id} className="grid gap-3 rounded-control border border-borde bg-fondo p-3">
            <legend className="sr-only">Tramo {i + 1}</legend>
            <div className="grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
              <Seleccion etiqueta="Sede" autoFocus={i === 0} value={f.sedeId} onChange={(e) => cambiar(f.id, { sedeId: e.target.value })}>
                <option value="">Elige…</option>
                {abiertas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </Seleccion>
              <Campo etiqueta="Desde" type="time" value={f.desde} onChange={(e) => cambiar(f.id, { desde: e.target.value })} />
              <Campo etiqueta="Hasta" type="time" value={f.hasta} onChange={(e) => cambiar(f.id, { hasta: e.target.value })} />
              <Boton variante="fantasma" icono={Trash2} onClick={() => poner(filas.filter((x) => x.id !== f.id))}>Quitar</Boton>
            </div>
            <div role="group" aria-label={`Quiénes trabajan en el tramo ${i + 1}`} className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-tinta">Quiénes</span>
              {trabajadores.map((t) => (
                <Opcion key={t.id} seleccionada={f.quienes.includes(t.id)}
                  onClick={() => cambiar(f.id, { quienes: alternar(f.quienes, t.id) })}>
                  {t.nombre}
                </Opcion>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          {/* El tramo nuevo arranca con los mismos del anterior: es el relevo de sede del equipo. */}
          <Boton variante="secundario" icono={Plus}
            onClick={() => poner([...filas, nueva(Math.max(-1, ...filas.map((f) => f.id)) + 1, filas.at(-1)?.quienes ?? [])])}>
            Añadir tramo
          </Boton>
          {libres.length > 0 && <p className="text-sm text-tinta-suave">Descansan: {libres.map((t) => t.nombre).join(', ')}</p>}
        </div>
        {dias.length > 1 && (
          <div role="group" aria-label="Repetir en otros días" className="flex flex-wrap items-center gap-2 border-t border-borde pt-3">
            <span className="text-sm font-medium text-tinta">Repetir en</span>
            {dias.filter((d) => d !== dia).map((d) => (
              <Opcion key={d} seleccionada={repetir.includes(d)} onClick={() => setRepetir(alternar(repetir, d))}>
                {DIAS[d - 1].largo}
              </Opcion>
            ))}
            {repetir.length > 0 && <p className="basis-full text-sm text-tinta-suave">Se reemplaza lo que haya en esos días.</p>}
          </div>
        )}
        {(error || fallo) && <Aviso tono="error">{error || fallo}</Aviso>}
        <div className="flex flex-wrap gap-2 border-t border-borde pt-3">
          <Boton type="submit" cargando={guardando}>Guardar</Boton>
          <Boton variante="fantasma" onClick={cerrar}>Cancelar</Boton>
        </div>
      </form>
    </Tarjeta>
  )
}
