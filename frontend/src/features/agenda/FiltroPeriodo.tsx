import { ChevronDown, ListFilter } from 'lucide-react'
import { useState } from 'react'
import { Boton, Campo, Opcion } from '../../components/ui'
import { hoy, sumarDias } from '../../lib/formato'

/** Periodos rápidos de la agenda. La semana va de lunes a domingo. */
function periodos(dia = hoy()) {
  const lunes = sumarDias(dia, -((new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7))
  return [
    { texto: 'Hoy', desde: dia, hasta: dia },
    { texto: 'Mañana', desde: sumarDias(dia, 1), hasta: sumarDias(dia, 1) },
    { texto: 'Esta semana', desde: lunes, hasta: sumarDias(lunes, 6) },
    { texto: 'Próxima semana', desde: sumarDias(lunes, 7), hasta: sumarDias(lunes, 13) },
  ]
}

interface Props {
  desde: string
  hasta: string
  onCambio: (desde: string, hasta: string) => void
}

/** Botón de filtro con los periodos rápidos y, al lado, el rango de fechas libre. */
export function FiltroPeriodo({ desde, hasta, onCambio }: Props) {
  const [abierto, setAbierto] = useState(false)
  const opciones = periodos()
  const actual = opciones.find((p) => p.desde === desde && p.hasta === hasta)

  return (
    <>
      <div className="relative grid gap-1"
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false) }}
        onKeyDown={(e) => { if (e.key === 'Escape') setAbierto(false) }}>
        <span aria-hidden="true" className="font-semibold text-tinta">Periodo</span>
        <Boton variante="secundario" icono={ListFilter} aria-expanded={abierto} aria-label={`Filtro: ${actual?.texto ?? 'Rango'}`}
          onClick={() => setAbierto(!abierto)}>
          {actual?.texto ?? 'Rango'}
          <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
        </Boton>
        {abierto && (
          <div role="group" aria-label="Periodos"
            className="absolute top-full left-0 z-10 mt-1 grid w-48 gap-1 rounded-control border border-borde bg-superficie p-2 shadow-suave">
            {opciones.map((p) => (
              <Opcion key={p.texto} seleccionada={p === actual}
                onClick={() => { onCambio(p.desde, p.hasta); setAbierto(false) }}>{p.texto}</Opcion>
            ))}
          </div>
        )}
      </div>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Rango de fechas</legend>
        {/* Si un extremo se cruza con el otro, el otro lo acompaña. */}
        <Campo etiqueta="Desde" type="date" value={desde}
          onChange={(e) => { const v = e.target.value; if (v) onCambio(v, v > hasta ? v : hasta) }} />
        <Campo etiqueta="Hasta" type="date" value={hasta}
          onChange={(e) => { const v = e.target.value; if (v) onCambio(v < desde ? v : desde, v) }} />
      </fieldset>
    </>
  )
}
