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

/** 1 = lunes … 7 = domingo. */
export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** Horas como "HH:mm" o "HH:mm:ss". */
export interface Horario {
  diaSemana: DiaSemana
  horaApertura: string
  horaCierre: string
}

export interface Sede {
  id: number
  nombre: string
  direccion: string
  activa: boolean
  horarios: Horario[]
}

export interface DatosSede {
  nombre: string
  direccion: string
}

/** `email` y `esAdmin` solo los recibe el administrador. */
export interface Trabajador {
  id: number
  nombre: string
  activo: boolean
  email?: string
  esAdmin?: boolean
}

export interface DatosTrabajador {
  nombre: string
  email: string
  passwordInicial: string | null
}

export interface Asignacion {
  groomerId: number
  diaSemana: DiaSemana
  sedeId: number
}

export interface Ausencia {
  id: number
  groomerId: number
  groomerNombre: string
  fecha: string
}

export type EstadoCita = 'CONFIRMADA' | 'RECIBIDA' | 'EN_ATENCION' | 'LISTA_PARA_RECOGER' | 'ENTREGADA' | 'CANCELADA' | 'NO_ASISTIO'
export type CanalCita = 'EN_LINEA' | 'WHATSAPP' | 'LOCAL'

/** Sin `fecha` trae `dias` (AAAA-MM-DD con cupo); con `fecha` trae `franjas` (inicio ISO con desfase). */
export interface Disponibilidad {
  duracionMin: number
  valorTotal: number
  dias: string[] | null
  franjas: string[] | null
}

export interface DatosCita {
  mascotaId: number
  servicioIds: number[]
  sedeId: number
  inicio: string
  indicaciones: string | null
  /** Solo el personal: WHATSAPP o LOCAL. */
  canal?: CanalCita
}

/** No trae alertas internas: es la misma para el cliente y el personal. */
export interface Cita {
  id: number
  codigo: string
  estado: EstadoCita
  canal: CanalCita
  mascota: { id: number; nombre: string }
  sede: { id: number; nombre: string; direccion: string }
  inicio: string
  fin: string
  horaEstimadaRecogida: string
  valorTotal: number
  indicaciones: string | null
  servicios: { id: number; nombre: string; duracionMin: number; valor: number }[]
}
