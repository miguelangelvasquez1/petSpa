import type { ButtonHTMLAttributes, ComponentProps, HTMLAttributes, ReactNode } from 'react'
import { useId, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowLeft, BellRing, CalendarCheck, Check, CircleAlert, CircleCheck, CircleCheckBig, CircleX, ClipboardCheck, Eye, EyeOff, Info,
  LoaderCircle, Scissors, TriangleAlert, UserX,
} from 'lucide-react'
import { Link } from 'react-router'
import type { EstadoCita as Estado } from '../api/tipos'
import { ESTADOS_CITA } from '../lib/formato'

/*
 * Componentes compartidos (V-12 del plan visual, docs/plan-visual.md). Solo usan los tokens de src/index.css.
 * Íconos de lucide-react, siempre decorativos (aria-hidden) y acompañados de texto.
 */

// Anillo de foco visible con teclado, común a botones, enlaces y opciones.
const FOCO = 'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario-600'

const VARIANTES = {
  primario: 'bg-primario-600 text-white shadow-suave hover:bg-primario-700 active:bg-primario-800',
  secundario: 'border border-borde bg-superficie text-tinta hover:border-primario-300 hover:bg-primario-50 active:bg-primario-100',
  peligro: 'border border-error-600 bg-superficie text-error-700 hover:bg-error-50 active:bg-error-100',
  fantasma: 'text-primario-700 hover:bg-primario-50 active:bg-primario-100',
}
// 44 px de alto como mínimo, para usarlos con el pulgar (guía visual).
const BASE_BOTON = `inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 font-semibold
  transition-colors duration-150 motion-safe:active:translate-y-px ${FOCO}`

type Variante = keyof typeof VARIANTES

const icono5 = 'size-5 shrink-0'

/**
 * `icono`: componente de lucide que se pinta antes del texto. `cargando`: deshabilita el botón y cambia el ícono
 * por un spinner; el texto se conserva para que el nombre accesible no cambie.
 */
export function Boton({ variante = 'primario', className = '', type = 'button', icono: Icono, cargando = false,
  disabled, children, ...resto }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; icono?: LucideIcon; cargando?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={`${BASE_BOTON} ${VARIANTES[variante]} disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...resto}
    >
      {cargando ? <LoaderCircle aria-hidden="true" className={`${icono5} animate-spin`} />
        : Icono && <Icono aria-hidden="true" className={icono5} />}
      {children}
    </button>
  )
}

export function BotonEnlace({ variante = 'primario', className = '', icono: Icono, children, ...resto }:
  ComponentProps<typeof Link> & { variante?: Variante; icono?: LucideIcon }) {
  return (
    <Link className={`${BASE_BOTON} ${VARIANTES[variante]} ${className}`} {...resto}>
      {Icono && <Icono aria-hidden="true" className={icono5} />}
      {children}
    </Link>
  )
}

// El relleno horizontal va aparte (`px-3`, o `pr-3 pl-10` con ícono) para no repetir clases del mismo tipo.
const ENTRADA_BASE = `min-h-11 w-full rounded-control border border-borde bg-superficie py-2 text-base text-tinta
  placeholder:text-tinta-suave file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primario-50 file:px-3 file:py-1
  file:font-semibold file:text-primario-700 hover:file:bg-primario-100 transition-colors outline-none hover:border-primario-300
  focus:border-primario-600 focus:outline-2 focus:outline-offset-0 focus:outline-primario-600
  aria-invalid:border-error-600 aria-invalid:bg-error-50 aria-invalid:focus:outline-error-600
  disabled:cursor-not-allowed disabled:bg-fondo disabled:text-tinta-suave`
const ENTRADA = `${ENTRADA_BASE} px-3`

interface PropsCampo {
  etiqueta: string
  error?: string
  ayuda?: string
}

function Envoltura({ id, etiqueta, error, ayuda, requerido, children }:
  PropsCampo & { id: string; requerido?: boolean; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm font-medium text-tinta">
        {etiqueta}
        {requerido && <span aria-hidden="true" className="text-error-700"> *</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-nota`} role="alert" className="flex items-start gap-1 text-sm text-error-700">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error}
        </p>
      ) : ayuda && <p id={`${id}-nota`} className="text-sm text-tinta-suave">{ayuda}</p>}
    </div>
  )
}

const accesibilidad = (id: string, { error, ayuda }: PropsCampo, requerido?: boolean) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error || ayuda ? `${id}-nota` : undefined,
  'aria-required': requerido,
})

/**
 * `requerido` solo marca el campo; la validación la hace Zod, con mensajes propios.
 * `icono`: ícono decorativo de lucide dentro del campo, a la izquierda (p. ej. `icono={Search}` en una búsqueda).
 */
export function Campo({ etiqueta, error, ayuda, requerido, icono: Icono, ...resto }:
  PropsCampo & { requerido?: boolean; icono?: LucideIcon } & ComponentProps<'input'>) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  // Los campos de contraseña llevan un botón para ver u ocultar lo escrito.
  const esClave = resto.type === 'password'
  const entrada = (
    <input className={Icono ? `${ENTRADA_BASE} pr-3 pl-10` : esClave ? `${ENTRADA_BASE} pr-12 pl-3` : ENTRADA}
      {...accesibilidad(id, { etiqueta, error, ayuda }, requerido)} {...resto}
      type={esClave && visible ? 'text' : resto.type} />
  )
  return (
    <Envoltura {...{ id, etiqueta, error, ayuda, requerido }}>
      {esClave ? (
        <div className="relative">
          {entrada}
          <button type="button" onClick={() => setVisible(v => !v)} aria-pressed={visible}
            aria-label={visible ? 'Ocultar contraseña' : 'Ver contraseña'}
            className={`absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-control
              text-tinta-suave hover:bg-primario-50 hover:text-primario-700 ${FOCO}`}>
            {visible ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
          </button>
        </div>
      ) : Icono ? (
        <div className="relative">
          {entrada}
          <Icono aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-tinta-suave" />
        </div>
      ) : entrada}
    </Envoltura>
  )
}

export function CampoLargo({ etiqueta, error, ayuda, requerido, ...resto }:
  PropsCampo & { requerido?: boolean } & ComponentProps<'textarea'>) {
  const id = useId()
  return (
    <Envoltura {...{ id, etiqueta, error, ayuda, requerido }}>
      <textarea rows={3} className={ENTRADA} {...accesibilidad(id, { etiqueta, error, ayuda }, requerido)} {...resto} />
    </Envoltura>
  )
}

export function Seleccion({ etiqueta, error, ayuda, requerido, ...resto }:
  PropsCampo & { requerido?: boolean } & ComponentProps<'select'>) {
  const id = useId()
  return (
    <Envoltura {...{ id, etiqueta, error, ayuda, requerido }}>
      <select className={`${ENTRADA} cursor-pointer`} {...accesibilidad(id, { etiqueta, error, ayuda }, requerido)} {...resto} />
    </Envoltura>
  )
}

export function Casilla({ children, error, ayuda, ...resto }:
  ComponentProps<'input'> & { children: ReactNode; error?: string; ayuda?: string }) {
  const id = useId()
  const nota = error || ayuda ? `${id}-nota` : undefined
  return (
    <div className="grid gap-1">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-tinta">
        <input type="checkbox" className={`size-5 shrink-0 cursor-pointer rounded accent-primario-600 ${FOCO}`}
          aria-invalid={error ? true : undefined} aria-describedby={nota} {...resto} />
        <span>{children}</span>
      </label>
      {error ? (
        <p id={nota} role="alert" className="flex items-start gap-1 text-sm text-error-700">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error}
        </p>
      ) : ayuda && <p id={nota} className="text-sm text-tinta-suave">{ayuda}</p>}
    </div>
  )
}

// Fondo 100, borde 200 y texto 800 (contraste AA medido en index.css).
const TONOS = {
  error: 'border-error-200 bg-error-100 text-error-800',
  exito: 'border-exito-200 bg-exito-100 text-exito-800',
  alerta: 'border-alerta-200 bg-alerta-100 text-alerta-800',
  info: 'border-info-200 bg-info-100 text-info-800',
  neutro: 'border-borde bg-fondo text-tinta-suave',
  marca: 'border-primario-200 bg-primario-100 text-primario-800',
}
type TonoChip = keyof typeof TONOS
type TonoAviso = Exclude<TonoChip, 'marca'>

const ICONO_AVISO: Record<TonoAviso, LucideIcon> = {
  error: CircleAlert, exito: CircleCheck, alerta: TriangleAlert, info: Info, neutro: Info,
}

export function Aviso({ tono, children }: { tono: TonoAviso; children: ReactNode }) {
  const Icono = ICONO_AVISO[tono]
  return (
    <div role={tono === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-control border px-4 py-3 text-sm ${TONOS[tono]}`}>
      <Icono aria-hidden="true" className={`${icono5} mt-px`} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function Chip({ tono, children }: { tono: TonoChip; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-pildora border px-2.5 py-0.5 text-xs font-semibold ${TONOS[tono]}`}>
      {children}
    </span>
  )
}

const ESTILO_ESTADO: Record<Estado, [TonoChip, LucideIcon]> = {
  CONFIRMADA: ['info', CalendarCheck],
  RECIBIDA: ['marca', ClipboardCheck],
  EN_ATENCION: ['alerta', Scissors],
  LISTA_PARA_RECOGER: ['exito', BellRing],
  ENTREGADA: ['neutro', CircleCheckBig],
  CANCELADA: ['neutro', CircleX],
  NO_ASISTIO: ['error', UserX],
}

/** Estado de una cita con su tono e ícono, definidos en un solo lugar. El texto sale de ESTADOS_CITA. */
export function EstadoCita({ estado }: { estado: Estado }) {
  const [tono, Icono] = ESTILO_ESTADO[estado] ?? ['neutro', Info]
  return (
    <Chip tono={tono}>
      <Icono aria-hidden="true" className="size-3.5 shrink-0" />
      {ESTADOS_CITA[estado] ?? estado}
    </Chip>
  )
}

const TONO_TARJETA = {
  normal: 'border-borde bg-superficie',
  marca: 'border-primario-200 bg-superficie', // formulario destacado (nuevo trabajador)
  error: 'border-error-200 bg-error-50', // alerta interna activa o confirmación peligrosa
  apagada: 'border-borde bg-fondo', // inactivos o pasados (cita cancelada, servicio desactivado); sin sombra
}

/**
 * Variantes de la tarjeta. Existen para no pelear con las clases de la base desde la pantalla: Tailwind no
 * garantiza qué clase gana entre dos del mismo tipo (`p-4` de la base y `p-0` local), y antes se usaba `p-0!`.
 * - `relleno={false}` quita el `p-4`; la pantalla pone el suyo (`p-6 sm:p-8`) o ninguno (tarjeta con franjas).
 * - `tono`: `normal`, `marca`, `error` o `apagada`.
 * - `elevada`: sombra más marcada (tarjeta principal del ingreso).
 */
interface VarianteTarjeta { relleno?: boolean; tono?: keyof typeof TONO_TARJETA; elevada?: boolean }

function claseTarjeta({ relleno = true, tono = 'normal', elevada = false }: VarianteTarjeta) {
  const sombra = elevada ? 'shadow-elevada' : tono === 'apagada' ? '' : 'shadow-suave'
  return `rounded-tarjeta border ${TONO_TARJETA[tono]} ${sombra} ${relleno ? 'p-4' : ''}`
}

export function Tarjeta({ className = '', relleno, tono, elevada, ...resto }: ComponentProps<'div'> & VarianteTarjeta) {
  return <div className={`${claseTarjeta({ relleno, tono, elevada })} ${className}`} {...resto} />
}

/** Tarjeta que es un enlace completo: hover con borde de marca y sombra, y foco visible con teclado. */
export function TarjetaEnlace({ className = '', relleno, tono, ...resto }:
  ComponentProps<typeof Link> & Omit<VarianteTarjeta, 'elevada'>) {
  return (
    <Link
      className={`${claseTarjeta({ relleno, tono })} block text-tinta transition duration-150 hover:border-primario-300
        hover:shadow-elevada ${FOCO} ${className}`}
      {...resto}
    />
  )
}

/** Enlace de texto secundario (ingreso, registro, recuperar): 44 px de alto, subrayado de marca y foco visible. */
export function Enlace({ className = '', icono: Icono, children, ...resto }: ComponentProps<typeof Link> & { icono?: LucideIcon }) {
  return (
    <Link
      className={`inline-flex min-h-11 items-center gap-2 rounded-control px-2 font-semibold text-primario-700 underline
        decoration-primario-300 underline-offset-4 transition-colors hover:text-primario-800 hover:decoration-primario-700 ${FOCO} ${className}`}
      {...resto}
    >
      {Icono && <Icono aria-hidden="true" className={icono5} />}
      {children}
    </Link>
  )
}

const TONO_ICONO = {
  marca: 'bg-primario-50 text-primario-700',
  secundario: 'bg-secundario-100 text-secundario-800',
  cielo: 'bg-cielo-100 text-cielo-800',
  exito: 'bg-exito-100 text-exito-800',
  alerta: 'bg-alerta-100 text-alerta-800',
  error: 'bg-error-100 text-error-800',
  neutro: 'bg-fondo text-tinta-suave',
}
const TAMANO_ICONO = { xs: ['size-7', 'size-4'], sm: ['size-8', 'size-4.5'], md: ['size-9', 'size-5'], lg: ['size-10', 'size-5'] } as const

/** Ícono decorativo en un cuadro suave (datos de las fichas, títulos de sección, cifras de reportes). */
export function IconoCaja({ icono: Icono, tono = 'marca', tamano = 'md' }:
  { icono: LucideIcon; tono?: keyof typeof TONO_ICONO; tamano?: keyof typeof TAMANO_ICONO }) {
  const [caja, icono] = TAMANO_ICONO[tamano]
  return (
    <span aria-hidden="true" className={`flex ${caja} shrink-0 items-center justify-center rounded-control ${TONO_ICONO[tono]}`}>
      <Icono aria-hidden="true" className={icono} />
    </span>
  )
}

/**
 * Título de sección o de tarjeta con ícono (Nunito, `text-lg`). `pequeno`: `text-base`, para secciones de formulario.
 * `alerta`: texto e ícono en rojo (alerta interna activa). `como="legend"` para la leyenda de un `fieldset`.
 */
export function TituloSeccion({ icono: Icono, como: Etiqueta = 'h2', pequeno = false, alerta = false, className = '', children, ...resto }:
  HTMLAttributes<HTMLElement> & { icono: LucideIcon; como?: 'h2' | 'h3' | 'legend'; pequeno?: boolean; alerta?: boolean }) {
  return (
    <Etiqueta className={`flex items-center gap-2 font-titulo font-bold ${pequeno ? 'text-base' : 'text-lg'}
      ${alerta ? 'text-error-800' : 'text-tinta'} ${className}`} {...resto}>
      <Icono aria-hidden="true" className={`size-5 shrink-0 ${alerta ? 'text-error-700' : 'text-primario-700'}`} />
      {children}
    </Etiqueta>
  )
}

/**
 * Fila de un resumen dentro de un `dl` (confirmación de agendar, detalle de la cita): ícono, nombre y valor.
 * En el celular el valor va debajo del nombre; desde sm, en tres columnas.
 */
export function Dato({ icono: Icono, titulo, children }: { icono: LucideIcon; titulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[1.25rem_1fr] gap-x-3 gap-y-0.5 py-3 sm:grid-cols-[1.25rem_10rem_1fr]">
      <Icono aria-hidden="true" className="mt-0.5 size-5 text-primario-700" />
      <dt className="text-sm text-tinta-suave">{titulo}</dt>
      <dd className="col-start-2 min-w-0 wrap-break-word text-tinta sm:col-start-3">{children}</dd>
    </div>
  )
}

/**
 * Dato de una ficha (mascota, cliente, recepción): ícono en cuadro, nombre y valor. Va dentro de un `dl`.
 * `claseValor` (si no está vacía) reemplaza el `font-medium` del valor (p. ej. `text-tinta-suave` cuando falta el dato).
 */
export function DatoFicha({ icono, nombre, className = '', claseValor = '', children }:
  { icono: LucideIcon; nombre: string; className?: string; claseValor?: string; children: ReactNode }) {
  return (
    <div className={`flex gap-3 ${className}`}>
      <IconoCaja icono={icono} />
      <div className="min-w-0">
        <dt className="text-sm text-tinta-suave">{nombre}</dt>
        <dd className={`wrap-break-word ${claseValor || 'font-medium'}`}>{children}</dd>
      </div>
    </div>
  )
}

/** Inicial del nombre en un círculo (decorativa: el nombre va al lado). `grande` para la cabecera de una ficha. */
export function Inicial({ nombre, grande = false }: { nombre: string; grande?: boolean }) {
  return (
    <span aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-pildora bg-secundario-100 font-titulo font-bold text-secundario-800
        ${grande ? 'size-16 text-2xl shadow-suave ring-2 ring-superficie sm:size-20 sm:text-3xl' : 'size-11 text-lg'}`}>
      {nombre.trim().charAt(0).toUpperCase()}
    </span>
  )
}

export function Encabezado({ titulo, volver, children }: { titulo: string; volver?: string; children?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-center gap-2">
      {volver && (
        <Link to={volver} aria-label="Volver"
          className={`flex size-11 items-center justify-center rounded-control text-tinta transition-colors hover:bg-primario-50 ${FOCO}`}>
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 font-titulo text-xl font-bold wrap-break-word text-tinta md:text-2xl">{titulo}</h1>
      {children}
    </header>
  )
}

export function Cargando() {
  return (
    <div role="status" className="grid justify-items-center gap-3 py-8 text-center text-tinta-suave">
      <LoaderCircle aria-hidden="true" className="size-8 animate-spin text-primario-600" />
      <span>Cargando…</span>
    </div>
  )
}

export function FalloCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className="grid justify-items-center gap-3 py-8 text-center">
      <span className="flex size-12 items-center justify-center rounded-pildora bg-error-100 text-error-700">
        <CircleAlert aria-hidden="true" className="size-6" />
      </span>
      <p role="alert" className="text-tinta">{mensaje}</p>
      <Boton variante="secundario" onClick={reintentar}>Reintentar</Boton>
    </div>
  )
}

/** Lista o búsqueda sin resultados. `accion`: normalmente un Boton o BotonEnlace. */
export function EstadoVacio({ icono: Icono = Info, titulo, children, accion }:
  { icono?: LucideIcon; titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-tarjeta border border-dashed border-borde bg-superficie px-4 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-pildora bg-primario-50 text-primario-600">
        <Icono aria-hidden="true" className="size-6" />
      </span>
      <p className="font-titulo text-lg font-bold text-tinta">{titulo}</p>
      {children && <div className="max-w-prose text-sm text-tinta-suave">{children}</div>}
      {accion && <div className="mt-2">{accion}</div>}
    </div>
  )
}

/**
 * Opción elegible (sede, día, hora o mascota): un `button type="button"` con `aria-pressed`.
 * Reemplaza directamente a `<button type="button" aria-pressed={x} className={opcion(x)}>` de Agendar y Reprogramar.
 */
export function Opcion({ seleccionada, className = '', children, ...resto }:
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed' | 'type'> & { seleccionada: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={seleccionada}
      className={`inline-flex min-h-11 items-center gap-2 rounded-control border px-3 py-2 text-sm text-tinta transition-colors
        disabled:cursor-not-allowed disabled:opacity-50 ${FOCO}
        ${seleccionada ? 'border-primario-600 bg-primario-50 font-medium ring-1 ring-primario-600'
          : 'border-borde bg-superficie hover:border-primario-300 hover:bg-primario-50'} ${className}`}
      {...resto}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {seleccionada && <Check aria-hidden="true" className="size-4 shrink-0 text-primario-700" />}
    </button>
  )
}

/**
 * Grupo de segmentos para cambiar de vista (Hoy / Mañana, Próximas / Pasadas).
 * Roles: un `role="group"` con `aria-label={etiqueta}` y un `button` por opción con `aria-pressed`
 * (no usa tablist/tab, así las pantallas conservan sus `section aria-label` como regiones y sus pruebas).
 * En pruebas: `getByRole('button', { name: 'Mañana', pressed: false })`.
 */
export function Pestanas<T extends string>({ etiqueta, opciones, valor, onCambio, className = '' }: {
  etiqueta: string
  opciones: readonly { valor: T; texto: string; cantidad?: number }[]
  valor: T
  onCambio: (valor: T) => void
  className?: string
}) {
  return (
    <div role="group" aria-label={etiqueta}
      className={`inline-flex max-w-full gap-1 overflow-x-auto rounded-control border border-borde bg-fondo p-1 ${className}`}>
      {opciones.map((o) => {
        const activa = o.valor === valor
        return (
          <button key={o.valor} type="button" aria-pressed={activa} onClick={() => onCambio(o.valor)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${FOCO}
              ${activa ? 'bg-superficie text-primario-700 shadow-suave' : 'text-tinta-suave hover:bg-superficie/60 hover:text-tinta'}`}>
            {o.texto}
            {o.cantidad !== undefined && (
              <span className={`rounded-pildora px-2 text-xs tabular-nums ${activa ? 'bg-primario-100 text-primario-800' : 'bg-borde text-tinta'}`}>
                {o.cantidad}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Tabla con scroll horizontal, borde y cabecera con estilo. `titulo` va como `<caption>` (nombre accesible de la tabla).
 * Los hijos son `thead`/`tbody` normales; las celdas toman el estilo de aquí.
 */
export function Tabla({ titulo, className = '', children }: { titulo?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`overflow-x-auto rounded-tarjeta border border-borde bg-superficie shadow-suave ${className}`}>
      <table className="w-full text-left text-sm text-tinta
        [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2
        [&_thead_th]:bg-fondo [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:tracking-wide [&_thead_th]:text-tinta-suave [&_thead_th]:uppercase
        [&_tbody_tr]:border-t [&_tbody_tr]:border-borde [&_tbody_tr:hover]:bg-primario-50/40">
        {titulo && <caption className="px-3 pt-3 pb-2 text-left font-titulo text-base font-bold">{titulo}</caption>}
        {children}
      </table>
    </div>
  )
}

/** Indicador «Paso 2 de 5» con barra segmentada. El texto es visible y la barra es decorativa. */
export function Pasos({ actual, total, titulos }: { actual: number; total: number; titulos?: string[] }) {
  const titulo = titulos?.[actual - 1]
  return (
    <div className="grid gap-2">
      <p className="text-sm text-tinta-suave">
        <span className="font-semibold text-primario-700">Paso {actual} de {total}</span>
        {titulo && <>: <span className="text-tinta">{titulo}</span></>}
      </p>
      <div aria-hidden="true" className="flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-pildora transition-colors ${i < actual ? 'bg-primario-600' : 'bg-borde'}`} />
        ))}
      </div>
    </div>
  )
}
