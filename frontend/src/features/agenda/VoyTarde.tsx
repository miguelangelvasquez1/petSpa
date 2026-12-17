import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Check, Clock, MapPin, Phone, Send, Timer, X } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { TurnoHoy } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Casilla, Chip, Opcion, Tarjeta, TituloSeccion } from '../../components/ui'
import { hora, horaActualMas, horaDe, telefonoLegible } from '../../lib/formato'

const ATAJOS = [15, 30, 45, 60]
const claveDe = (t: TurnoHoy) => `${t.groomerId}-${t.sedeId}-${t.desde}`

/**
 * «Voy tarde»: el trabajador (o un administrador por él) indica a qué hora llega a su turno de hoy. La web deja de
 * ofrecer ese rato y se avisa por WhatsApp a los clientes cuya cita se corre, que ya vienen marcados.
 */
export function VoyTarde({ admin, cerrar }: { admin: boolean; cerrar: () => void }) {
  const consultas = useQueryClient()
  const turnos = useQuery({ queryKey: ['retrasos', 'turnos'], queryFn: api.turnosDeHoy })
  const [elegido, setElegido] = useState('')
  const [llegada, setLlegada] = useState('')
  /** Solo lo que la persona cambió; lo demás sigue la selección sugerida. */
  const [marcas, setMarcas] = useState<Record<number, boolean>>({})
  const turno = turnos.data?.find((t) => claveDe(t) === elegido) ?? (turnos.data?.length === 1 ? turnos.data[0] : undefined)

  const afectadas = useQuery({
    queryKey: ['retrasos', 'afectadas', turno?.groomerId, turno?.sedeId, llegada],
    queryFn: () => api.citasAfectadas(turno!.groomerId, turno!.sedeId, llegada),
    enabled: !!turno && !!llegada,
  })
  const refrescar = () => Promise.all(['retrasos', 'agenda', 'ausencias', 'sin-cupo']
    .map((clave) => consultas.invalidateQueries({ queryKey: [clave] })))
  const citas = afectadas.data ?? []
  const marcada = (c: (typeof citas)[number]) => c.tieneCanal && (marcas[c.citaId] ?? !c.yaAvisado)
  const elegidas = citas.filter(marcada).map((c) => c.citaId)
  const registrar = useMutation({
    mutationFn: () => api.registrarRetraso({ groomerId: turno!.groomerId, sedeId: turno!.sedeId, llegada, citaIds: elegidas }),
    // También si falla: la agenda pudo cambiar mientras se elegía.
    onSettled: () => { setMarcas({}); return refrescar() },
  })
  const quitar = useMutation({ mutationFn: api.quitarRetraso, onSuccess: refrescar })
  const cambiar = (cambio: { turno?: string; llegada?: string }) => {
    if (cambio.turno !== undefined) setElegido(cambio.turno)
    if (cambio.llegada !== undefined) setLlegada(cambio.llegada)
    setMarcas({})
    registrar.reset()
    quitar.reset()
  }

  return (
    <Tarjeta className="mb-5 grid gap-4" role="region" aria-label={admin ? 'Trabajador con retraso' : 'Voy tarde'}>
      <div className="flex items-start justify-between gap-3">
        <div className="grid gap-1">
          <TituloSeccion icono={Timer}>{admin ? 'Trabajador con retraso' : 'Voy tarde'}</TituloSeccion>
          <p className="text-sm text-tinta-suave">
            Dejamos de ofrecer ese rato en la web y avisamos a los clientes cuya cita se corre. Podrán esperar, reprogramar o cancelar.
          </p>
        </div>
        <Boton variante="fantasma" icono={X} onClick={cerrar}>Cerrar</Boton>
      </div>

      {turnos.error ? <Aviso tono="error">{mensajeDe(turnos.error)}</Aviso>
        : !turnos.data ? <Cargando />
          : turnos.data.length === 0 ? <Aviso tono="info">{admin ? 'No quedan turnos por hoy.' : 'No tienes más turnos hoy.'}</Aviso>
            : (
              <>
                <div role="group" aria-label="Turno" className="grid gap-2 sm:grid-cols-2">
                  {turnos.data.map((t) => (
                    <Opcion key={claveDe(t)} seleccionada={t === turno} className="text-left" onClick={() => cambiar({ turno: claveDe(t) })}>
                      <span className="grid min-w-0">
                        {admin && <span className="font-semibold">{t.groomerNombre}</span>}
                        <span className="flex items-center gap-1.5"><MapPin aria-hidden="true" className="size-4 shrink-0" />{t.sedeNombre}</span>
                        <span className="text-tinta-suave tabular-nums">
                          {hora(t.desde)} a {hora(t.hasta)}{t.llegada && ` · llega a las ${hora(t.llegada)}`}
                        </span>
                      </span>
                    </Opcion>
                  ))}
                </div>
                {turno?.retrasoId && (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-sm text-tinta">Retraso registrado: llega a las {hora(turno.llegada!)}.</p>
                    <Boton variante="secundario" icono={Check} cargando={quitar.isPending} onClick={() => quitar.mutate(turno.retrasoId!)}>
                      {admin ? 'Ya llegó' : 'Ya llegué'}
                    </Boton>
                  </div>
                )}
                {quitar.isError && <Aviso tono="error">{mensajeDe(quitar.error)}</Aviso>}
                {turno && (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-full sm:w-56">
                      <Campo etiqueta={admin ? '¿A qué hora llega?' : '¿A qué hora llegas?'} type="time" value={llegada}
                        onChange={(e) => cambiar({ llegada: e.target.value })} />
                    </div>
                    {ATAJOS.map((m) => (
                      <Boton key={m} variante="secundario" icono={Clock} onClick={() => cambiar({ llegada: horaActualMas(m) })}>
                        En {m} min
                      </Boton>
                    ))}
                  </div>
                )}
                {turno && llegada && (afectadas.error ? <Aviso tono="error">{mensajeDe(afectadas.error)}</Aviso>
                  : !afectadas.data ? <Cargando />
                    : (
                      <>
                        {citas.length === 0 ? <Aviso tono="exito">Ninguna cita se corre con esa hora de llegada.</Aviso> : (
                          <ul aria-label="Clientes afectados" className="divide-y divide-borde rounded-control border border-borde">
                            {citas.map((c) => (
                              <li key={c.citaId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                                <div className="min-w-0 flex-1 basis-56">
                                  <Casilla checked={marcada(c)} disabled={!c.tieneCanal}
                                    onChange={(e) => setMarcas({ ...marcas, [c.citaId]: e.target.checked })}>
                                    <span className="font-semibold whitespace-nowrap tabular-nums text-secundario-900">{horaDe(c.inicio)}</span>
                                    {' '}· {c.mascota} · {c.cliente}
                                  </Casilla>
                                </div>
                                <Chip tono="alerta"><Timer aria-hidden="true" className="size-3.5 shrink-0" />{c.retrasoMin} min tarde</Chip>
                                {c.yaAvisado && <Chip tono="exito"><Check aria-hidden="true" className="size-3.5 shrink-0" />Avisado</Chip>}
                                {!c.tieneCanal && (
                                  <Chip tono="alerta"><Phone aria-hidden="true" className="size-3.5 shrink-0" />Llamar: {telefonoLegible(c.telefono)}</Chip>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                        <Boton icono={Send} className="w-full sm:w-auto sm:justify-self-start" cargando={registrar.isPending}
                          onClick={() => registrar.mutate()}>
                          {elegidas.length > 0 ? `Registrar retraso y avisar (${elegidas.length})` : 'Registrar retraso sin avisar'}
                        </Boton>
                      </>
                    ))}
                {registrar.isError && <Aviso tono="error">{mensajeDe(registrar.error)}</Aviso>}
                {registrar.data && (
                  <Aviso tono="exito">
                    Retraso registrado.{' '}
                    {registrar.data.programados === 1 && 'Estamos enviando 1 aviso.'}
                    {registrar.data.programados > 1 && `Estamos enviando ${registrar.data.programados} avisos.`}
                  </Aviso>
                )}
              </>
            )}
    </Tarjeta>
  )
}
