// Tipos del contrato de la API. Deben coincidir con los DTO del backend (ver /v3/api-docs).
export type Rol = 'CLIENTE' | 'GROOMER' | 'ADMIN'
export type Tamano = 'MINI' | 'PEQUENO' | 'MEDIANO' | 'GRANDE' | 'GIGANTE'
export type Temperamento = 'TRANQUILO' | 'JUGUETON' | 'TIMIDO' | 'REACTIVO'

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
  desparasitacionVence: string | null
  temperamento: Temperamento | null
  notas: string | null
}

export interface Mascota extends DatosMascota {
  id: number
  clienteId: number
  tieneFoto: boolean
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

/** Un tramo de la semana. Un día puede tener varios; sin horas es todo el horario de la sede. */
export interface Asignacion {
  groomerId: number
  diaSemana: DiaSemana
  sedeId: number
  horaInicio: string | null
  horaFin: string | null
}

export type TramoDia = Omit<Asignacion, 'groomerId'>

/** Un tramo en una sede con quienes lo trabajan. */
export interface Bloque {
  sedeId: number
  horaInicio: string | null
  horaFin: string | null
  groomerIds: number[]
}

export interface DatosDias {
  diasSemana: DiaSemana[]
  tramos: Bloque[]
}

/** Sin horas son días completos; con horas, ese tramo de cada día del rango. */
export interface Ausencia {
  id: number
  groomerId: number
  groomerNombre: string
  desde: string
  hasta: string
  horaInicio: string | null
  horaFin: string | null
  /** Llegada tarde: `horaFin` es la hora estimada de llegada. */
  retraso?: boolean
}

export interface DatosAusencia {
  groomerId: number
  desde: string
  hasta: string | null
  horaInicio: string | null
  horaFin: string | null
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
  servicios: { id: number; nombre: string; descripcion?: string | null; duracionMin: number; valor: number }[]
  /** Minutos de retraso que el negocio le avisó al cliente; null si va a tiempo. */
  retrasoMin?: number | null
}

/** Ficha de recepción y fila de la agenda (HU-8, HU-17). Solo la recibe el personal: lleva alertas internas. */
export interface CitaPersonal extends Omit<Cita, 'mascota'> {
  cliente: { id: number; nombre: string; telefono: string; propietarioComplicado: boolean }
  mascota: {
    id: number
    nombre: string
    raza: string
    tamano: Tamano
    fechaNacimiento: string | null
    temperamento: Temperamento | null
    notas: string | null
    tieneFoto: boolean
    desparasitacionVence: string | null
    agresiva: boolean
    noAdmitir: boolean
  }
  groomer: { id: number; nombre: string } | null
  horaLlegada: string | null
  horaLista: string | null
  horaEntrega: string | null
  motivoCancelacion: string | null
  /** null si la tolerancia de llegada aún no está definida. */
  llegadaTarde: boolean | null
  avisosFallidos: { id: number; tipo: TipoPlantilla; error: string | null }[]
}

export interface AgendaDia {
  fecha: string
  /** null = todas las sedes. */
  sedeId: number | null
  citas: CitaPersonal[]
}

/** Condiciones de puntualidad que ve el cliente (REQ-25). null = pendiente de definir. */
export interface Condiciones {
  toleranciaLlegadaMin: number | null
  plazoRecogidaMin: number | null
  anticipacionCancelarH: number | null
}

export interface Parametro {
  clave: string
  valor: string | null
  tipo: 'ENTERO' | 'BOOLEANO' | 'TEXTO'
  editable: boolean
  pendiente: boolean
  descripcion: string
}

export type TipoPlantilla = 'CONFIRMACION' | 'RECORDATORIO' | 'MASCOTA_LISTA' | 'SEGUNDO_AVISO' | 'ADELANTAR_CITA' | 'RETRASO'
export type EstadoPlantilla = 'BORRADOR' | 'EN_REVISION' | 'VIGENTE' | 'RECHAZADA'

export interface Plantilla {
  tipo: TipoPlantilla
  nombreMeta: string
  idioma: string
  texto: string
  estadoMeta: EstadoPlantilla
  variables: { posicion: number; nombre: string; descripcion: string }[]
}

export interface EstadoCanal {
  canal: 'LOG' | 'MANUAL' | 'CLOUD_API'
  conexion: 'CONECTADO' | 'NO_CONFIGURADO' | 'ERROR'
  detalle: string
}

export interface Notificacion {
  id: number
  tipo: TipoPlantilla
  canal: 'WHATSAPP' | 'EMAIL' | 'MANUAL'
  estado: 'PROGRAMADA' | 'ENVIADA' | 'ENTREGADA' | 'LEIDA' | 'FALLIDA' | 'CANCELADA'
  programadaPara: string
  enviadaEn: string | null
  intentos: number
  error: string | null
}

// ---- Sprint 4: solo personal (alertas internas y contacto, Ley 1581) salvo el reporte, que es del ADMIN ----

export type Alerta = 'AGRESIVA' | 'NO_ADMITIR' | 'PROPIETARIO_COMPLICADO'

export interface Observacion {
  id: number
  citaId: number | null
  texto: string
  /** Nombre del trabajador o, si no tiene perfil de trabajador, su correo. */
  autor: string
  fecha: string
}

/** HU-10 y HU-18. */
export interface Historial {
  mascotaId: number
  citas: {
    id: number
    codigo: string
    estado: EstadoCita
    inicio: string
    sede: { id: number; nombre: string; direccion: string }
    groomer: { id: number; nombre: string } | null
    servicios: { id: number; nombre: string; duracionMin: number; valor: number }[]
    valorTotal: number
    indicaciones: string | null
    motivoCancelacion: string | null
    observaciones: Observacion[]
  }[]
  observacionesGenerales: Observacion[]
  cambiosAlerta: { alerta: Alerta; etiqueta: string; activa: boolean; autor: string; fecha: string }[]
}

/** HU-13: `plazoVencido` y `venceEn` son null si el plazo de recogida no está definido. */
export interface PendienteRecoger {
  id: number
  codigo: string
  mascota: { id: number; nombre: string }
  cliente: { id: number; nombre: string; telefono: string; propietarioComplicado: boolean }
  sede: { id: number; nombre: string; direccion: string }
  horaLista: string
  minutosEsperando: number
  venceEn: string | null
  plazoVencido: boolean | null
}

/** HU-14. */
export type TipoAvisoAgendados = 'ADELANTAR_CITA' | 'RETRASO'

export interface CandidatoAviso {
  citaId: number
  codigo: string
  inicio: string
  mascota: string
  cliente: string
  telefono: string
  yaAvisado: boolean
  /** false: el cliente no acepta WhatsApp ni tiene correo; hay que llamarlo. */
  tieneCanal: boolean
}

/** Turno de hoy que aún no termina. `retrasoId` y `llegada`: el retraso ya registrado, o null. */
export interface TurnoHoy {
  groomerId: number
  groomerNombre: string
  sedeId: number
  sedeNombre: string
  desde: string
  hasta: string
  retrasoId: number | null
  llegada: string | null
}

/** Cita que se corre si el trabajador llega tarde. `yaAvisado`: ya se le avisaron esos mismos minutos. */
export interface CitaAfectada extends CandidatoAviso {
  retrasoMin: number
}

/** HU-11. Los ingresos son estimados: valor de la cita al reservar, no pagos. */
export interface TotalesReporte {
  citas: number
  atendidas: number
  enCurso: number
  canceladas: number
  noAsistio: number
  ingresosEstimados: number
  ingresosPorRealizar: number
}

export interface Reporte {
  desde: string
  hasta: string
  sedeId: number | null
  totales: TotalesReporte
  porEstado: { estado: EstadoCita; citas: number; valor: number }[]
  porSede: { id: number; nombre: string; totales: TotalesReporte }[]
  porTrabajador: { id: number; nombre: string; totales: TotalesReporte }[]
}
