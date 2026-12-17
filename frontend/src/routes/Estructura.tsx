import type { LucideIcon } from 'lucide-react'
import { CalendarDays, ChartColumn, CircleHelp, ClipboardList, House, LogOut, MapPin, PawPrint, Scissors, Settings, User, Users } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { api } from '../api/endpoints'
import type { Rol } from '../api/tipos'
import { InstalarApp } from '../components/InstalarApp'
import { Marca } from '../components/Marca'
import { NOMBRE_NEGOCIO } from '../config'
import { guardarSesion, useSesion } from '../lib/sesion'

const MENU: Record<Rol, { a: string; Icono: LucideIcon; texto: string }[]> = {
  CLIENTE: [
    { a: '/inicio', Icono: House, texto: 'Inicio' },
    { a: '/citas', Icono: CalendarDays, texto: 'Citas' },
    { a: '/mascotas', Icono: PawPrint, texto: 'Mascotas' },
    { a: '/perfil', Icono: User, texto: 'Perfil' },
  ],
  GROOMER: [
    { a: '/agenda', Icono: ClipboardList, texto: 'Agenda' },
    { a: '/clientes', Icono: Users, texto: 'Clientes' },
  ],
  ADMIN: [
    { a: '/agenda', Icono: ClipboardList, texto: 'Agenda' },
    { a: '/clientes', Icono: Users, texto: 'Clientes' },
    { a: '/admin/servicios', Icono: Scissors, texto: 'Servicios' },
    { a: '/admin/sedes', Icono: MapPin, texto: 'Sedes' },
    { a: '/admin/reportes', Icono: ChartColumn, texto: 'Reportes' },
    { a: '/admin/configuracion', Icono: Settings, texto: 'Ajustes' },
  ],
}

const NOMBRE_ROL: Record<Rol, string> = {
  CLIENTE: 'Cliente',
  GROOMER: 'Groomer',
  ADMIN: 'Administrador',
}

const FOCO = 'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario-600'

/*
 * Enlace del menú. En el celular: ícono arriba y texto abajo, con una rayita magenta arriba y el ícono en una
 * píldora cuando está activo. En md+: fila con ícono y texto, fondo primario-50 y barra a la izquierda cuando está activo.
 */
const ENLACE = [
  'group relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium text-tinta-suave',
  'transition-colors duration-150 hover:text-tinta aria-[current=page]:font-semibold aria-[current=page]:text-primario-700',
  // Indicador del activo en el celular: rayita arriba.
  'before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-b-full before:bg-primario-600 before:opacity-0 aria-[current=page]:before:opacity-100',
  // En pantallas grandes: fila, fondo y barra a la izquierda.
  'md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-control md:px-3 md:text-[0.9375rem]',
  'md:hover:bg-fondo md:aria-[current=page]:bg-primario-50 md:aria-[current=page]:hover:bg-primario-50',
  'md:before:inset-x-auto md:before:inset-y-2 md:before:left-0 md:before:h-auto md:before:w-1 md:before:rounded-r-full md:before:rounded-bl-none',
  FOCO,
].join(' ')

/** Sale de inmediato en el dispositivo y anula el token en segundo plano: la API puede tardar en despertar. */
function cerrarSesion() {
  api.cerrarSesion().catch(() => {}) // sin internet el token no se anula, pero ya no queda en el dispositivo y vence solo
  guardarSesion(null)
}

/** Barra inferior en el celular y menú lateral en pantallas grandes. */
export function Estructura() {
  const usuario = useSesion()!.usuario
  const rol = NOMBRE_ROL[usuario.rol]
  return (
    <div className="min-h-dvh bg-fondo md:grid md:grid-cols-[15rem_1fr] md:grid-rows-[auto_1fr]">
      <header className="border-b border-borde bg-linear-to-r from-cielo-50 via-superficie to-primario-50 md:col-span-2">
        <div className="flex items-center justify-between gap-3 px-4 py-2 md:px-6">
          <span className="flex min-w-0 flex-1 items-center gap-2 font-titulo text-base font-extrabold leading-tight text-secundario-950 sm:text-lg">
            <Marca className="size-8 shrink-0 text-secundario-950" />
            <span className="line-clamp-2 text-balance wrap-break-word" title={NOMBRE_NEGOCIO}>{NOMBRE_NEGOCIO}</span>
          </span>
          <div className="flex min-w-0 max-w-[45%] shrink-0 items-center gap-1 sm:gap-3">
            <p className="min-w-0 text-right leading-tight">
              {usuario.nombre && (
                <span className="block truncate text-sm font-semibold text-tinta">{usuario.nombre}</span>
              )}
              <span className={usuario.nombre ? 'block text-xs text-tinta-suave' : 'text-sm font-medium text-tinta-suave'}>
                {rol}
              </span>
            </p>
            <Link
              to="/ayuda"
              aria-label="Ayuda y contacto"
              title="Ayuda y contacto"
              className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-control text-tinta-suave transition-colors hover:bg-superficie hover:text-primario-700 ${FOCO}`}
            >
              <CircleHelp aria-hidden="true" className="size-5" />
            </Link>
            <button
              type="button"
              onClick={cerrarSesion}
              className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-control px-2 text-sm font-medium text-tinta-suave transition-colors hover:bg-superficie hover:text-primario-700 ${FOCO}`}
            >
              <LogOut aria-hidden="true" className="size-5 sm:size-4" />
              <span className="sr-only sm:not-sr-only">Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] shadow-elevada md:static md:border-t-0 md:border-r md:pb-0 md:shadow-none"
      >
        <div className="flex md:sticky md:top-0 md:flex-col md:gap-1 md:p-3">
          {MENU[usuario.rol].map(({ a, Icono, texto }) => (
            <NavLink key={a} to={a} className={ENLACE}>
              <span className="flex h-7 w-12 items-center justify-center rounded-pildora transition-colors group-aria-[current=page]:bg-primario-50 md:h-auto md:w-auto md:group-aria-[current=page]:bg-transparent">
                <Icono aria-hidden="true" className="size-5 shrink-0" />
              </span>
              {texto}
            </NavLink>
          ))}
        </div>
      </nav>
      <main className="mx-auto w-full max-w-5xl p-4 pb-28 md:p-8">
        <InstalarApp descartable className="mb-4" />
        <Outlet />
      </main>
    </div>
  )
}
