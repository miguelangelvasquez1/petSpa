import { Aviso } from '../../components/ui'
import { fecha, hoy } from '../../lib/formato'

/**
 * HU-19: cuál carnet está vencido y desde cuándo; «Carnet sin registrar» si no hay ninguna fecha. Solo advierte: que
 * bloquee la agenda depende del parámetro CARNET_BLOQUEA_AGENDA.
 */
export function AlertaCarnet({ vacunacionVence, desparasitacionVence }:
  { vacunacionVence: string | null; desparasitacionVence: string | null }) {
  if (!vacunacionVence && !desparasitacionVence) return <Aviso tono="alerta">Carnet sin registrar.</Aviso>
  const vencidas: string[] = []
  const hoyIso = hoy()
  if (vacunacionVence && vacunacionVence < hoyIso) vencidas.push(`La vacunación está vencida desde el ${fecha(vacunacionVence)}.`)
  if (desparasitacionVence && desparasitacionVence < hoyIso) vencidas.push(`La desparasitación está vencida desde el ${fecha(desparasitacionVence)}.`)
  if (vencidas.length === 0) return null
  return <Aviso tono="alerta">{vencidas.join(' ')}</Aviso>
}
