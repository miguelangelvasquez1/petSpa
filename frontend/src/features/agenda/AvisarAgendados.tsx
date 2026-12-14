import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { CitaPersonal, TipoAvisoAgendados } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Casilla, Chip, Tarjeta } from '../../components/ui'
import { horaDe, telefonoLegible } from '../../lib/formato'

const TEXTOS: Record<TipoAvisoAgendados, { titulo: string; ayuda: string; vacio: string }> = {
  ADELANTAR_CITA: {
    titulo: 'Avisar a siguientes clientes',
    ayuda: 'Se les ofrece por WhatsApp adelantar su cita a la franja que quedó libre. Si alguno acepta, muévelo aquí y recibirá una nueva confirmación.',
    vacio: 'No hay más citas confirmadas después de esta en el día y la sede.',
  },
  RETRASO: {
    titulo: 'Avisar retraso',
    ayuda: 'Los clientes siguientes del día reciben un WhatsApp con los minutos de retraso.',
    vacio: 'No hay citas confirmadas después de esta en el día y la sede.',
  },
}

/**
 * HU-14: avisar con un clic a los clientes agendados después de esta cita (mismo día y sede). ADELANTAR_CITA para una
 * cita cancelada o que no asistió; RETRASO cuando la atención va tarde. Los avisos salen con el próximo envío programado.
 */
export function AvisarAgendados({ cita: c, tipo }: { cita: CitaPersonal; tipo: TipoAvisoAgendados }) {
  const consultas = useQueryClient()
  const clave = ['avisar', c.id, tipo]
  const { data, error } = useQuery({ queryKey: clave, queryFn: () => api.clientesAAvisar(c.id, tipo) })
  const [elegidas, setElegidas] = useState<number[]>([])
  const [minutos, setMinutos] = useState('')
  const [ahora] = useState(() => Date.now())
  const avisar = useMutation({
    mutationFn: () => api.avisarAgendados(c.id, tipo, elegidas, tipo === 'RETRASO' ? Number(minutos) : undefined),
    onSuccess: async () => {
      setElegidas([])
      await consultas.invalidateQueries({ queryKey: clave })
    },
  })
  const mover = useMutation({
    mutationFn: (citaId: number) => api.reprogramar(citaId, c.inicio, c.sede.id),
    onSuccess: () => consultas.invalidateQueries({ queryKey: ['agenda'] }),
  })
  const textos = TEXTOS[tipo]
  const minutosValidos = tipo !== 'RETRASO' || (Number(minutos) >= 5 && Number(minutos) <= 240)
  // Si la franja liberada ya empezó (no asistió), no se puede mover otra cita a esa hora: se reprograma a mano.
  const franjaFutura = new Date(c.inicio).getTime() > ahora
  const alternar = (id: number) => setElegidas((e) => e.includes(id) ? e.filter((x) => x !== id) : [...e, id])

  return (
    <Tarjeta className="grid gap-3">
      <h2 className="font-semibold">{textos.titulo}</h2>
      <p className="text-sm text-slate-600">{textos.ayuda}</p>
      {error ? <Aviso tono="error">{mensajeDe(error)}</Aviso>
        : !data ? <Cargando />
          : data.length === 0 ? <p className="text-sm text-slate-600">{textos.vacio}</p>
            : (
              <>
                <ul aria-label="Clientes a avisar" className="grid gap-1">
                  {data.map((k) => (
                    <li key={k.citaId} className="flex flex-wrap items-center gap-2">
                      <div className="flex-1">
                        <Casilla checked={elegidas.includes(k.citaId)} disabled={!k.tieneCanal} onChange={() => alternar(k.citaId)}>
                          {horaDe(k.inicio)} · {k.mascota} · {k.cliente}
                        </Casilla>
                      </div>
                      {k.yaAvisado && <Chip tono="exito">Avisado</Chip>}
                      {!k.tieneCanal && <Chip tono="alerta">Llamar: {telefonoLegible(k.telefono)}</Chip>}
                      {tipo === 'ADELANTAR_CITA' && franjaFutura && (
                        <Boton variante="secundario" disabled={mover.isPending} onClick={() => mover.mutate(k.citaId)}>
                          Mover a las {horaDe(c.inicio)}
                        </Boton>
                      )}
                    </li>
                  ))}
                </ul>
                {tipo === 'RETRASO' && (
                  <Campo etiqueta="Minutos de retraso" type="number" inputMode="numeric" min={5} max={240} value={minutos}
                    onChange={(e) => setMinutos(e.target.value)} ayuda="Entre 5 y 240." />
                )}
                {(avisar.isError || mover.isError) && <Aviso tono="error">{mensajeDe(avisar.error ?? mover.error)}</Aviso>}
                {avisar.data && (
                  <Aviso tono="exito">
                    {avisar.data.programados === 1 ? 'Se programó 1 aviso' : `Se programaron ${avisar.data.programados} avisos`}; sale en los próximos minutos.
                  </Aviso>
                )}
                {mover.isSuccess && <Aviso tono="exito">Cita movida. El cliente recibirá una nueva confirmación.</Aviso>}
                <Boton className="justify-self-start" disabled={elegidas.length === 0 || !minutosValidos || avisar.isPending}
                  onClick={() => avisar.mutate()}>
                  Enviar aviso{elegidas.length > 0 ? ` (${elegidas.length})` : ''}
                </Boton>
              </>
            )}
    </Tarjeta>
  )
}
