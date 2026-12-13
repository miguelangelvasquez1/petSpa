import { http } from './http'
import type {
  Cliente, DatosCliente, DatosMascota, DatosPerfil, DatosServicio, Mascota, Pagina, Perfil, Servicio, Sesion,
} from './tipos'

export interface DatosRegistro {
  nombre: string
  telefono: string
  email: string
  password: string
  aceptaPolitica: boolean
  aceptaWhatsapp: boolean
}

export type TipoImagen = 'foto' | 'carnet'

export const api = {
  registrar: (datos: DatosRegistro) => http.post<Sesion>('/auth/registro', datos),
  iniciarSesion: (datos: { email: string; password: string }) => http.post<Sesion>('/auth/login', datos),
  recuperar: (email: string) => http.enviar('POST', '/auth/recuperar', { email }),
  restablecer: (token: string, nuevaPassword: string) =>
    http.enviar('POST', '/auth/restablecer', { token, nuevaPassword }),

  miPerfil: () => http.get<Perfil>('/clientes/yo'),
  guardarMiPerfil: (datos: DatosPerfil) => http.put<Perfil>('/clientes/yo', datos),

  clientes: (q: string, pagina: number) =>
    http.get<Pagina<Cliente>>(`/clientes?${new URLSearchParams({ q, page: String(pagina) })}`),
  cliente: (id: number) => http.get<Cliente>(`/clientes/${id}`),
  crearCliente: (datos: DatosCliente) => http.post<Cliente>('/clientes', datos),
  guardarCliente: (id: number, datos: DatosCliente) => http.put<Cliente>(`/clientes/${id}`, datos),

  misMascotas: () => http.get<Mascota[]>('/mascotas'),
  mascotasDe: (clienteId: number) => http.get<Mascota[]>(`/mascotas?clienteId=${clienteId}`),
  mascota: (id: number) => http.get<Mascota>(`/mascotas/${id}`),
  /** `clienteId` solo lo necesita el personal. */
  crearMascota: (datos: DatosMascota, clienteId?: number) => http.post<Mascota>('/mascotas', { ...datos, clienteId }),
  guardarMascota: (id: number, datos: DatosMascota) => http.put<Mascota>(`/mascotas/${id}`, datos),
  eliminarMascota: (id: number) => http.enviar('DELETE', `/mascotas/${id}`),
  verImagen: (id: number, tipo: TipoImagen) => http.imagen(`/mascotas/${id}/${tipo}`),
  subirImagen: (id: number, tipo: TipoImagen, archivo: File) => {
    const formulario = new FormData()
    formulario.append('archivo', archivo)
    return http.enviar('PUT', `/mascotas/${id}/${tipo}`, formulario)
  },

  servicios: (incluirInactivos = false) =>
    http.get<Servicio[]>(`/servicios${incluirInactivos ? '?incluirInactivos=true' : ''}`),
  crearServicio: (datos: DatosServicio) => http.post<Servicio>('/servicios', datos),
  guardarServicio: (id: number, datos: DatosServicio) => http.put<Servicio>(`/servicios/${id}`, datos),
  cambiarEstadoServicio: (id: number, activo: boolean) => http.patch<Servicio>(`/servicios/${id}/estado`, { activo }),
}
