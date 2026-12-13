import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { useId } from 'react'
import { Link } from 'react-router'

const VARIANTES = {
  primario: 'bg-primario text-white hover:bg-teal-800',
  secundario: 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100',
  peligro: 'border border-red-600 bg-white text-red-700 hover:bg-red-50',
}
// 44 px de alto como mínimo, para usarlos con el pulgar (guía visual).
const BASE_BOTON = 'inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold transition-colors'

type Variante = keyof typeof VARIANTES

export function Boton({ variante = 'primario', className = '', type = 'button', ...resto }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      type={type}
      className={`${BASE_BOTON} ${VARIANTES[variante]} disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...resto}
    />
  )
}

export function BotonEnlace({ variante = 'primario', className = '', ...resto }:
  ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={`${BASE_BOTON} ${VARIANTES[variante]} ${className}`} {...resto} />
}

const ENTRADA = 'min-h-11 w-full rounded-xl border bg-white px-3 py-2 text-base aria-invalid:border-red-600 border-slate-300'

interface PropsCampo {
  etiqueta: string
  error?: string
  ayuda?: string
}

function Envoltura({ id, etiqueta, error, ayuda, requerido, children }:
  PropsCampo & { id: string; requerido?: boolean; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {etiqueta}
        {requerido && <span aria-hidden="true" className="text-red-700"> *</span>}
      </label>
      {children}
      {error ? <p id={`${id}-nota`} role="alert" className="text-sm text-red-700">{error}</p>
        : ayuda && <p id={`${id}-nota`} className="text-sm text-slate-600">{ayuda}</p>}
    </div>
  )
}

const accesibilidad = (id: string, { error, ayuda }: PropsCampo, requerido?: boolean) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error || ayuda ? `${id}-nota` : undefined,
  'aria-required': requerido,
})

/** `requerido` solo marca el campo; la validación la hace Zod, con mensajes propios. */
export function Campo({ etiqueta, error, ayuda, requerido, ...resto }:
  PropsCampo & { requerido?: boolean } & ComponentProps<'input'>) {
  const id = useId()
  return (
    <Envoltura {...{ id, etiqueta, error, ayuda, requerido }}>
      <input className={ENTRADA} {...accesibilidad(id, { etiqueta, error, ayuda }, requerido)} {...resto} />
    </Envoltura>
  )
}

export function CampoLargo({ etiqueta, error, ayuda, ...resto }: PropsCampo & ComponentProps<'textarea'>) {
  const id = useId()
  return (
    <Envoltura {...{ id, etiqueta, error, ayuda }}>
      <textarea rows={3} className={ENTRADA} {...accesibilidad(id, { etiqueta, error, ayuda })} {...resto} />
    </Envoltura>
  )
}

export function Seleccion({ etiqueta, error, ayuda, requerido, ...resto }:
  PropsCampo & { requerido?: boolean } & ComponentProps<'select'>) {
  const id = useId()
  return (
    <Envoltura {...{ id, etiqueta, error, ayuda, requerido }}>
      <select className={ENTRADA} {...accesibilidad(id, { etiqueta, error, ayuda }, requerido)} {...resto} />
    </Envoltura>
  )
}

export function Casilla({ children, ...resto }: ComponentProps<'input'> & { children: ReactNode }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" className="size-5 shrink-0 accent-primario" {...resto} />
      <span>{children}</span>
    </label>
  )
}

const TONOS = {
  error: 'bg-red-100 text-red-800',
  exito: 'bg-green-100 text-green-800',
  alerta: 'bg-amber-100 text-amber-900',
  neutro: 'bg-slate-200 text-slate-700',
}
type Tono = keyof typeof TONOS

export function Aviso({ tono, children }: { tono: Tono; children: ReactNode }) {
  return <div role={tono === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${TONOS[tono]}`}>{children}</div>
}

export function Chip({ tono, children }: { tono: Tono; children: ReactNode }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONOS[tono]}`}>{children}</span>
}

export function Tarjeta({ className = '', ...resto }: ComponentProps<'div'>) {
  return <div className={`rounded-2xl border border-slate-200 bg-white p-4 ${className}`} {...resto} />
}

export function Encabezado({ titulo, volver, children }: { titulo: string; volver?: string; children?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-center gap-2">
      {volver && (
        <Link to={volver} aria-label="Volver" className="flex size-11 items-center justify-center rounded-xl text-xl hover:bg-slate-200">←</Link>
      )}
      <h1 className="min-w-0 flex-1 text-xl font-semibold break-words">{titulo}</h1>
      {children}
    </header>
  )
}

export function Cargando() {
  return <p role="status" className="py-8 text-center text-slate-600">Cargando…</p>
}

export function FalloCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className="grid justify-items-center gap-3 py-8 text-center">
      <p role="alert">{mensaje}</p>
      <Boton variante="secundario" onClick={reintentar}>Reintentar</Boton>
    </div>
  )
}
