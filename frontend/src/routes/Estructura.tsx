import { NavLink, Outlet } from 'react-router'
import type { Rol } from '../api/tipos'
import { guardarSesion, useSesion } from '../lib/sesion'

const MENU: Record<Rol, { a: string; icono: string; texto: string }[]> = {
  CLIENTE: [
    { a: '/inicio', icono: '🏠', texto: 'Inicio' },
    { a: '/citas', icono: '📅', texto: 'Citas' },
    { a: '/mascotas', icono: '🐶', texto: 'Mascotas' },
    { a: '/perfil', icono: '👤', texto: 'Perfil' },
  ],
  GROOMER: [
    { a: '/agenda', icono: '📋', texto: 'Agenda' },
    { a: '/clientes', icono: '👥', texto: 'Clientes' },
  ],
  ADMIN: [
    { a: '/agenda', icono: '📋', texto: 'Agenda' },
    { a: '/clientes', icono: '👥', texto: 'Clientes' },
    { a: '/admin/servicios', icono: '✂️', texto: 'Servicios' },
    { a: '/admin/sedes', icono: '📍', texto: 'Sedes' },
    { a: '/admin/reportes', icono: '📊', texto: 'Reportes' },
    { a: '/admin/configuracion', icono: '⚙️', texto: 'Ajustes' },
  ],
}

/** Barra inferior en el celular y menú lateral en pantallas grandes. */
export function Estructura() {
  const usuario = useSesion()!.usuario
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[14rem_1fr] md:grid-rows-[auto_1fr]">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2 md:col-span-2">
        <span className="text-lg font-bold text-primario">🐾 PetSpa</span>
        <button type="button" onClick={() => guardarSesion(null)} className="min-h-11 px-2 text-sm font-medium text-slate-700 hover:underline">
          Cerrar sesión
        </button>
      </div>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:static md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3"
      >
        {MENU[usuario.rol].map(({ a, icono, texto }) => (
          <NavLink
            key={a}
            to={a}
            className="flex min-h-14 flex-1 flex-col items-center justify-center text-xs text-slate-600 aria-[current=page]:font-semibold aria-[current=page]:text-primario md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-base md:hover:bg-slate-100 md:aria-[current=page]:bg-teal-50"
          >
            <span aria-hidden="true" className="text-lg">{icono}</span>
            {texto}
          </NavLink>
        ))}
      </nav>
      <main className="mx-auto w-full max-w-3xl p-4 pb-24 md:p-6">
        <Outlet />
      </main>
    </div>
  )
}
