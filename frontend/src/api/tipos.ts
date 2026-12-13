// Tipos del contrato de la API. Deben coincidir con los DTO del backend (ver /v3/api-docs).
export type Rol = 'CLIENTE' | 'GROOMER' | 'ADMIN'
export type Tamano = 'PEQUENO' | 'MEDIANO' | 'GRANDE'

export interface Usuario {
  id: number
  email: string
  rol: Rol
  nombre: string | null
}

export interface Sesion {
  token: string
  expiraEn: string
  usuario: Usuario
}

export interface DatosMascota {
  nombre: string
  raza: string
  tamano: Tamano
  fechaNacimiento: string | null
  vacunacionVence: string | null
  desparasitacionVence: string | null
  notas: string | null
}

export interface Mascota extends DatosMascota {
  id: number
  clienteId: number
  tieneFoto: boolean
  tieneCarnet: boolean
  /** Alertas internas: la API solo las envía al personal. */
  agresiva?: boolean
  noAdmitir?: boolean
}

export interface DatosPerfil {
  nombre: string
  telefono: string
  direccion: string | null
  aceptaWhatsapp: boolean
}

export interface Perfil extends DatosPerfil {
  id: number
}

export interface DatosCliente extends DatosPerfil {
  propietarioComplicado: boolean
}

export interface Cliente extends DatosCliente {
  id: number
  tieneCuenta: boolean
}

export interface Pagina<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
}

/** Duración y valor nulos significan "pendiente de definir". */
export interface Tarifa {
  tamano: Tamano
  duracionMin: number | null
  valor: number | null
}

export interface Servicio {
  id: number
  nombre: string
  descripcion: string | null
  activo: boolean
  tarifas: Tarifa[]
}

export interface DatosServicio {
  nombre: string
  descripcion: string | null
  tarifas: { tamano: Tamano; duracionMin: number; valor: number }[]
}
