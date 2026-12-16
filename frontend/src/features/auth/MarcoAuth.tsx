import type { ReactNode } from 'react'
import logo from '../../assets/logo.png'
import { PieLegal } from '../../components/PieLegal'
import { Tarjeta } from '../../components/ui'
import { NOMBRE_NEGOCIO } from '../../config'

/** Patrón decorativo de huellas, muy suave, para el fondo de las pantallas de ingreso. */
function FondoHuellas() {
  return (
    <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute inset-0 size-full">
      <defs>
        <pattern id="huellas-petspa" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)">
          <g className="fill-secundario-200/30">
            <ellipse cx="14" cy="20" rx="3" ry="3.8" />
            <ellipse cx="20" cy="14" rx="3" ry="3.8" />
            <ellipse cx="27" cy="14" rx="3" ry="3.8" />
            <ellipse cx="33" cy="20" rx="3" ry="3.8" />
            <path d="M23.5 20c-4 0-8 5-8 8.5 0 2.4 2 3.5 4 3.5 1.6 0 2.5-.9 4-.9s2.4.9 4 .9c2 0 4-1.1 4-3.5 0-3.5-4-8.5-8-8.5z" />
          </g>
          <g className="fill-primario-200/30">
            <ellipse cx="74" cy="80" rx="3" ry="3.8" />
            <ellipse cx="80" cy="74" rx="3" ry="3.8" />
            <ellipse cx="87" cy="74" rx="3" ry="3.8" />
            <ellipse cx="93" cy="80" rx="3" ry="3.8" />
            <path d="M83.5 80c-4 0-8 5-8 8.5 0 2.4 2 3.5 4 3.5 1.6 0 2.5-.9 4-.9s2.4.9 4 .9c2 0 4-1.1 4-3.5 0-3.5-4-8.5-8-8.5z" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#huellas-petspa)" />
    </svg>
  )
}

export function MarcoAuth({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-linear-to-b from-cielo-100 via-cielo-50 to-fondo">
      <FondoHuellas />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-4 py-8">
        <img
          src={logo}
          alt={`${NOMBRE_NEGOCIO} · Peluquería canina`}
          width={160}
          height={160}
          className="mx-auto h-auto w-40 rounded-tarjeta shadow-elevada ring-4 ring-superficie sm:w-44"
        />
        <Tarjeta relleno={false} elevada className="p-6 sm:p-8">
          <h1 className="mb-5 font-titulo text-2xl font-extrabold text-secundario-950">{titulo}</h1>
          {children}
        </Tarjeta>
        <PieLegal />
      </main>
    </div>
  )
}
