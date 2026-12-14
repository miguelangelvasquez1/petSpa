import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { CalendarArrowUp, Check, Hourglass, Megaphone, Phone, Send, Users } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import type { CitaPersonal, TipoAvisoAgendados } from '../../api/tipos'
import { Aviso, Boton, Campo, Cargando, Casilla, Chip, Tarjeta } from '../../components/ui'
import { horaDe, telefonoLegible } from '../../lib/formato'

const TEXTOS: Record<TipoAvisoAgendados, { titulo: string; ayuda: string; vacio: string; icono: LucideIcon }> = {
  ADELANTAR_CITA: {
    titulo: 'Avisar a siguientes clientes',
    ayuda: 'Se les ofrece por WhatsApp adelantar su cita a la franja que quedó libre. Si alguno acepta, muévelo aquí y recibirá una nueva confirmación.',
    vacio: 'No hay más citas confirmadas después de esta en el día y la sede.',
    icono: Megaphone,
  },
  RETRASO: {
    titulo: 'Avisar retraso',
    ayuda: 'Los clientes siguientes del día reciben un WhatsApp con los minutos de retraso.',
    vacio: 'No hay citas confirmadas después de esta en el día y la sede.',
    icono: Hourglass,
  },
}

/**
 * HU-14: avisar con un clic a los clientes agendados después de esta cita (mismo día y sede). ADELANTAR_CITA para una
 * cita cancelada o que no asistió; RETRASO cuando la atención va tarde. Los avisos salen con el próximo envío programado.
 * Diseño (V-25, W7): un renglón por cliente (casilla con la hora destacada, estado del aviso y «Mover»), y el envío al final.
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
  const Icono = textos.icono
  const minutosValidos = tipo !== 'RETRASO' || (Number(minutos) >= 5 && Number(minutos) <= 240)
  // Si la franja liberada ya empezó (no asistió), no se puede mover otra cita a esa hora: se reprograma a mano.
  const franjaFutura = new Date(c.inicio).getTime() > ahora
  const alternar = (id: number) => setElegidas((e) => e.includes(id) ? e.filter((x) => x !== id) : [...e, id])

  return (
    <Tarjeta className="grid gap-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-pildora bg-secundario-100 text-secundario-700">
          <Icono aria-hidden="true" className="size-5" />
        </span>
        <div className="grid min-w-0 gap-1">
          <h2 className="font-titulo text-lg font-bold text-tinta">{textos.titulo}</h2>
          <p className="text-sm text-tinta-suave">{textos.ayuda}</p>
        </div>
      </div>
      {error ? <Aviso tono="error">{mensajeDe(error)}</Aviso>
        : !data ? <Cargando />
          : data.length === 0 ? (
            <p className="flex items-center gap-2 rounded-control border border-dashed border-borde bg-fondo px-3 py-3 text-sm text-tinta-suave">
              <Users aria-hidden="true" className="size-4 shrink-0" />{textos.vacio}
            </p>
          )
            : (
              <>
                <ul aria-label="Clientes a avisar" className="divide-y divide-borde rounded-control border border-borde">
                  {data.map((k) => (
                    <li key={k.citaId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                      <div className="min-w-0 flex-1 basis-56">
                        <Casilla checked={elegidas.includes(k.citaId)} disabled={!k.tieneCanal} onChange={() => alternar(k.citaId)}>
                          <span className="font-semibold whitespace-nowrap tabular-nums text-secundario-900">{horaDe(k.inicio)}</span>
                          {' '}· {k.mascota} · {k.cliente}
                        </Casilla>
                      </div>
                      {k.yaAvisado && <Chip tono="exito"><Check aria-hidden="true" className="size-3.5 shrink-0" />Avisado</Chip>}
                      {!k.tieneCanal && (
                        <Chip tono="alerta"><Phone aria-hidden="true" className="size-3.5 shrink-0" />Llamar: {telefonoLegible(k.telefono)}</Chip>
                      )}
                      {tipo === 'ADELANTAR_CITA' && franjaFutura && (
                        <Boton variante="secundario" icono={CalendarArrowUp} disabled={mover.isPending}
                          onClick={() => mover.mutate(k.citaId)} className="w-full sm:w-auto">
                          Mover a las {horaDe(c.inicio)}
                        </Boton>
                      )}
                    </li>
                  ))}
                </ul>
                {tipo === 'RETRASO' && (
                  <div className="max-w-xs">
                    <Campo etiqueta="Minutos de retraso" type="number" inputMode="numeric" min={5} max={240} value={minutos}
                      onChange={(e) => setMinutos(e.target.value)} ayuda="Entre 5 y 240." />
                  </div>
                )}
                {(avisar.isError || mover.isError) && <Aviso tono="error">{mensajeDe(avisar.error ?? mover.error)}</Aviso>}
                {avisar.data && (
                  <Aviso tono="exito">
                    {avisar.data.programados === 1 ? 'Se programó 1 aviso' : `Se programaron ${avisar.data.programados} avisos`}; sale en los próximos minutos.
                  </Aviso>
                )}
                {mover.isSuccess && <Aviso tono="exito">Cita movida. El cliente recibirá una nueva confirmación.</Aviso>}
                <Boton icono={Send} className="w-full sm:w-auto sm:justify-self-start" cargando={avisar.isPending}
                  disabled={elegidas.length === 0 || !minutosValidos} onClick={() => avisar.mutate()}>
                  Enviar aviso{elegidas.length > 0 ? ` (${elegidas.length})` : ''}
                </Boton>
              </>
            )}
    </Tarjeta>
  )
}
