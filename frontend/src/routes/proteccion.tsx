import { Navigate, Outlet } from 'react-router'
import type { Rol } from '../api/tipos'
import { useSesion } from '../lib/sesion'

const INICIO: Record<Rol, string> = { CLIENTE: '/inicio', GROOMER: '/clientes', ADMIN: '/admin/servicios' }

/** Solo mejora la navegación: quien protege los datos es la API. */
export function Protegida({ roles }: { roles: Rol[] }) {
  const sesion = useSesion()
  if (!sesion) return <Navigate to="/ingresar" replace />
  return roles.includes(sesion.usuario.rol) ? <Outlet /> : <IrAlInicio />
}

export function SoloSinSesion() {
  return useSesion() ? <IrAlInicio /> : <Outlet />
}

export function IrAlInicio() {
  const sesion = useSesion()
  return <Navigate to={sesion ? INICIO[sesion.usuario.rol] : '/ingresar'} replace />
}
