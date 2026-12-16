import type { Asignacion, DiaSemana, Sede } from '../../api/tipos'

/** Menor y mayor número de trabajadores presentes a la vez en la sede ese día, dentro de su horario. */
export function presentes(sede: Sede, dia: DiaSemana, asignaciones: Asignacion[]) {
  const horario = sede.horarios.find((h) => h.diaSemana === dia)
  if (!horario) return { minimo: 0, maximo: 0 }
  const turnos = asignaciones.filter((a) => a.sedeId === sede.id && a.diaSemana === dia)
    .map((a) => ({ desde: a.horaInicio ?? horario.horaApertura, hasta: a.horaFin ?? horario.horaCierre }))
  // La presencia solo cambia donde empieza o termina un tramo.
  const cortes = [horario.horaApertura, ...turnos.flatMap((t) => [t.desde, t.hasta])]
    .filter((c) => c >= horario.horaApertura && c < horario.horaCierre)
  const conteos = cortes.map((c) => turnos.filter((t) => t.desde <= c && t.hasta > c).length)
  return { minimo: Math.min(...conteos), maximo: Math.max(...conteos) }
}
