import { Aviso } from '../../components/ui'
import { fecha, hoy } from '../../lib/formato'

/**
 * HU-19: cuál carnet está vencido y desde cuándo; «Carnet sin registrar» si no hay ninguna fecha. Con `alDia` (la fecha
 * de la cita) también avisa lo que vencerá antes de ese día. Solo advierte: que bloquee la reserva en línea depende del
 * parámetro CARNET_BLOQUEA_AGENDA.
 */
export function AlertaCarnet({ vacunacionVence, desparasitacionVence, alDia }:
  { vacunacionVence: string | null; desparasitacionVence: string | null; alDia?: string }) {
  if (!vacunacionVence && !desparasitacionVence) return <Aviso tono="alerta">Carnet sin registrar.</Aviso>
  const hoyIso = hoy()
  const limite = alDia && alDia > hoyIso ? alDia : hoyIso
  const mensaje = (nombre: string, vence: string | null) => {
    if (!vence || vence >= limite) return null
    return vence < hoyIso ? `${nombre} está vencida desde el ${fecha(vence)}.` : `${nombre} vence el ${fecha(vence)}, antes de la cita.`
  }
  const avisos = [mensaje('La vacunación', vacunacionVence), mensaje('La desparasitación', desparasitacionVence)].filter(Boolean)
  if (avisos.length === 0) return null
  return <Aviso tono="alerta">{avisos.join(' ')}</Aviso>
}
