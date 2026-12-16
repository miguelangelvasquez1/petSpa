import type { ComponentProps } from 'react'
import type { Tamano } from '../../api/tipos'
import { Chip } from '../../components/ui'
import { TAMANOS } from '../../lib/formato'

// Escala de la silueta: una persona de 1,70 m ocupa 96 unidades del dibujo (de y = 2 a y = 98).
const SUELO = 98
const UNIDADES_POR_CM = 96 / 170
// Perro de referencia: la cruz (hombros) está a 50 unidades del suelo del dibujo base (y = 38 sobre el suelo en y = 88).
const PERRO = `M4 28 L14 18 L18 8 L24 16 L28 22 L32 38 L80 38 Q92 36 96 26 L98 28 Q96 44 86 46 L88 88 L80 88 L76 60
  L44 60 L40 88 L32 88 L30 52 Q24 44 20 38 L8 36 L2 32 Z`

/** Persona de 1,70 m y el perro a escala, con una línea punteada en la altura de la cruz. Decorativa: el texto la describe. */
export function Silueta({ alturaCm }: { alturaCm: number }) {
  const cruz = alturaCm * UNIDADES_POR_CM
  const escala = cruz / 50
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true" focusable="false" className="h-auto w-full">
      <line x1="0" x2="120" y1={SUELO} y2={SUELO} className="stroke-borde" strokeWidth="1" />
      <g className="fill-secundario-200">
        <circle cx="16" cy="8" r="5.5" />
        <rect x="10" y="15" width="12" height="33" rx="4" />
        <rect x="5.5" y="16" width="4" height="28" rx="2" />
        <rect x="22.5" y="16" width="4" height="28" rx="2" />
        <rect x="10.5" y="45" width="5" height="53" rx="2" />
        <rect x="16.5" y="45" width="5" height="53" rx="2" />
      </g>
      <line x1="8" x2="118" y1={SUELO - cruz} y2={SUELO - cruz} className="stroke-primario-400" strokeWidth="0.8" strokeDasharray="2 2" />
      <path d={PERRO} transform={`translate(30 ${SUELO - 88 * escala}) scale(${escala})`} className="fill-primario-600" />
    </svg>
  )
}

/**
 * Selector de tamaño con siluetas: cada opción es un radio nativo (sirve con `register` de React Hook Form y con el teclado).
 * `recomendados`: tamaños que se marcan como «Recomendado» según la raza y la edad.
 */
export function SelectorTamano({ error, recomendados = [], ...radio }:
  Omit<ComponentProps<'input'>, 'type' | 'value'> & { error?: string; recomendados?: Tamano[] }) {
  return (
    <fieldset className="grid gap-2" aria-describedby={error ? 'tamano-error' : 'tamano-ayuda'}>
      <legend className="mb-1 text-sm font-medium text-tinta">
        Tamaño<span aria-hidden="true" className="text-error-700"> *</span>
      </legend>
      <p id="tamano-ayuda" className="text-sm text-tinta-suave">
        Manda el peso. La silueta muestra hasta dónde le llega a una persona de 1,70 m, medido a los hombros del perro.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TAMANOS.map((t) => (
          <label key={t.valor}
            className="relative grid cursor-pointer content-start gap-1 rounded-control border border-borde bg-superficie p-2 text-sm text-tinta
              transition-colors hover:border-primario-300 has-checked:border-primario-600 has-checked:bg-primario-50 has-checked:ring-1
              has-checked:ring-primario-600 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primario-600">
            <input type="radio" value={t.valor} className="sr-only" aria-invalid={error ? true : undefined} {...radio} />
            <Silueta alturaCm={t.alturaCm} />
            <span className="font-titulo font-bold">{t.texto}</span>
            <span className="font-semibold text-primario-800">{t.peso}</span>
            <span className="text-xs text-tinta-suave">{t.referencia}</span>
            {recomendados.includes(t.valor) && <span className="justify-self-start"><Chip tono="exito">Recomendado</Chip></span>}
          </label>
        ))}
      </div>
      {error && <p id="tamano-error" role="alert" className="text-sm text-error-700">{error}</p>}
    </fieldset>
  )
}
