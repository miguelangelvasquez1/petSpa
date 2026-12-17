import { http } from './http'
import type {
  AgendaDia, Asignacion, Ausencia, Cita, CitaPersonal, Cliente, Condiciones, DatosCita, Disponibilidad, DatosCliente, DatosMascota,
  DatosPerfil, DatosSede, DatosServicio, DatosTrabajador, EstadoCanal, EstadoCita, EstadoPlantilla, Horario, Mascota,
  Notificacion, Pagina, Parametro, Perfil, Plantilla, Sede, Servicio, Sesion, TipoPlantilla, Trabajador, TramoDia, DatosAusencia, DatosDias,
  CandidatoAviso, Historial, Observacion, PendienteRecoger, Reporte, TipoAvisoAgendados, TurnoHoy, CitaAfectada,
} from './tipos'

export interface DatosRegistro {
  nombre: string
  telefono: string
  email: string
  password: string
  aceptaPolitica: boolean
  aceptaWhatsapp: boolean
}

export type TipoImagen = 'foto'

export const api = {
  registrar: (datos: DatosRegistro) => http.post<Sesion>('/auth/registro', datos),
  iniciarSesion: (datos: { email: string; password: string }) => http.post<Sesion>('/auth/login', datos),
  recuperar: (email: string) => http.enviar('POST', '/auth/recuperar', { email }),
  restablecer: (token: string, nuevaPassword: string) =>
    http.enviar('POST', '/auth/restablecer', { token, nuevaPassword }),

  /** Anula en el servidor el token de este dispositivo. */
  cerrarSesion: () => http.enviar('POST', '/auth/cerrar-sesion', undefined, true),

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

  sedes: (incluirInactivas = false) =>
    http.get<Sede[]>(`/sedes${incluirInactivas ? '?incluirInactivas=true' : ''}`),
  crearSede: (datos: DatosSede) => http.post<Sede>('/sedes', datos),
  guardarSede: (id: number, datos: DatosSede) => http.put<Sede>(`/sedes/${id}`, datos),
  cambiarEstadoSede: (id: number, activo: boolean) => http.patch<Sede>(`/sedes/${id}/estado`, { activo }),
  guardarHorarios: (id: number, horarios: Horario[]) => http.put<Sede>(`/sedes/${id}/horarios`, { horarios }),

  trabajadores: () => http.get<Trabajador[]>('/groomers'),
  crearTrabajador: (datos: DatosTrabajador) => http.post<Trabajador>('/groomers', datos),
  cambiarEstadoTrabajador: (id: number, activo: boolean) => http.patch<Trabajador>(`/groomers/${id}/estado`, { activo }),
  asignaciones: () => http.get<Asignacion[]>('/asignaciones'),
  /** Reemplaza esos días para todos los trabajadores activos (todo o nada). */
  guardarDias: (datos: DatosDias) => http.put<Asignacion[]>('/asignaciones', datos),
  /** Un elemento por tramo; los días que no vengan quedan de descanso. */
  guardarSemana: (groomerId: number, dias: TramoDia[]) =>
    http.put<Asignacion[]>(`/groomers/${groomerId}/asignaciones`, { dias }),

  ausencias: () => http.get<Ausencia[]>('/ausencias'),
  registrarAusencia: (datos: DatosAusencia) => http.post<Ausencia>('/ausencias', datos),
  eliminarAusencia: (id: number) => http.enviar('DELETE', `/ausencias/${id}`),

  /** Sin `fecha`: días con cupo. Con `fecha`: horas libres ese día. */
  disponibilidad: (mascotaId: number, servicioIds: number[], sedeId: number, fecha?: string) => {
    const q = new URLSearchParams({ mascotaId: String(mascotaId), servicioIds: servicioIds.join(','), sedeId: String(sedeId) })
    if (fecha) q.set('fecha', fecha)
    return http.get<Disponibilidad>(`/disponibilidad?${q}`)
  },
  reservar: (datos: DatosCita) => http.post<Cita>('/citas', datos),
  misCitas: () => http.get<Cita[]>('/citas'),
  cita: (id: number) => http.get<Cita>(`/citas/${id}`),
  cambiarIndicaciones: (id: number, indicaciones: string | null) =>
    http.patch<Cita>(`/citas/${id}/indicaciones`, { indicaciones }),
  /** HU-7: días (sin `fecha`) u horas libres para mover la cita, sin contarla a ella misma. */
  disponibilidadCita: (id: number, sedeId: number, fecha?: string) => {
    const q = new URLSearchParams({ sedeId: String(sedeId) })
    if (fecha) q.set('fecha', fecha)
    return http.get<Disponibilidad>(`/citas/${id}/disponibilidad?${q}`)
  },
  reprogramar: (id: number, inicio: string, sedeId: number) => http.post<Cita>(`/citas/${id}/reprogramar`, { inicio, sedeId }),
  cancelar: (id: number, motivo: string | null) => http.post<Cita>(`/citas/${id}/cancelar`, { motivo }),
  condiciones: () => http.get<Condiciones>('/condiciones'),

  /** Sin `sedeId`: la sede donde trabaja quien consulta (o todas). `hasta` solo si se piden varios días. */
  agenda: (fecha: string, sedeId?: number, hasta = fecha) => {
    const q = new URLSearchParams({ fecha })
    if (hasta !== fecha) q.set('hasta', hasta)
    if (sedeId) q.set('sedeId', String(sedeId))
    return http.get<AgendaDia>(`/agenda?${q}`)
  },
  buscarCitas: (q: string, fecha: string, hasta = fecha) => {
    const parametros = new URLSearchParams({ q, fecha })
    if (hasta !== fecha) parametros.set('hasta', hasta)
    return http.get<CitaPersonal[]>(`/citas/buscar?${parametros}`)
  },
  ficha: (id: number) => http.get<CitaPersonal>(`/citas/${id}/ficha`),
  /** `groomerId` solo al pasar a EN_ATENCION; sin él, la atiende quien hace el cambio. */
  cambiarEstado: (id: number, estado: EstadoCita, groomerId?: number) =>
    http.post<CitaPersonal>(`/citas/${id}/transiciones`, { estado, groomerId }),
  avisosDeCita: (id: number) => http.get<Notificacion[]>(`/citas/${id}/notificaciones`),
  reintentarAviso: (id: number) => http.post<Notificacion>(`/notificaciones/${id}/reintentar`, {}),
  enlaceManual: (id: number) => http.get<{ enlace: string }>(`/notificaciones/${id}/enlace-manual`),

  parametros: () => http.get<Parametro[]>('/parametros'),
  /** Un valor vacío deja el parámetro pendiente. */
  guardarParametros: (valores: Record<string, string | null>) => http.put<Parametro[]>('/parametros', { valores }),
  plantillas: () => http.get<Plantilla[]>('/plantillas'),
  guardarPlantilla: (tipo: TipoPlantilla,
    datos: { nombreMeta: string; idioma: string; texto: string; estadoMeta: EstadoPlantilla }) =>
    http.put<Plantilla>(`/plantillas/${tipo}`, datos),
  estadoCanal: () => http.get<EstadoCanal>('/notificaciones/canal'),

  // HU-10 y HU-18 (solo personal)
  historial: (mascotaId: number) => http.get<Historial>(`/mascotas/${mascotaId}/historial`),
  observar: (mascotaId: number, texto: string, citaId?: number) =>
    http.post<Observacion>(`/mascotas/${mascotaId}/observaciones`, { texto, citaId }),
  /** Lo que no se envíe no cambia. */
  marcarAlertas: (mascotaId: number, alertas: { agresiva?: boolean; noAdmitir?: boolean }) =>
    http.patch<Mascota>(`/mascotas/${mascotaId}/alertas`, alertas),
  marcarComplicado: (clienteId: number, propietarioComplicado: boolean) =>
    http.patch<Cliente>(`/clientes/${clienteId}/alertas`, { propietarioComplicado }),

  // HU-13 y HU-14 (solo personal)
  /** Citas confirmadas que se quedaron sin trabajadores suficientes. */
  citasSinCupo: (desde: string, hasta: string) => http.get<CitaPersonal[]>(`/citas/sin-cupo?desde=${desde}&hasta=${hasta}`),
  pendientesRecoger: (sedeId?: number) =>
    http.get<PendienteRecoger[]>(`/citas/pendientes-recoger${sedeId ? `?sedeId=${sedeId}` : ''}`),
  clientesAAvisar: (citaId: number, tipo: TipoAvisoAgendados) =>
    http.get<CandidatoAviso[]>(`/citas/${citaId}/clientes-a-avisar?tipo=${tipo}`),
  avisarAgendados: (citaId: number, tipo: TipoAvisoAgendados, citaIds: number[], retrasoMin?: number) =>
    http.post<{ programados: number; sinCanal: number[] }>(`/citas/${citaId}/avisar-agendados`, { tipo, citaIds, retrasoMin }),

  // «Voy tarde» (solo personal)
  /** El trabajador recibe sus turnos de hoy; el administrador, los de todos. */
  turnosDeHoy: () => http.get<TurnoHoy[]>('/retrasos/turnos'),
  citasAfectadas: (groomerId: number, sedeId: number, llegada: string) =>
    http.get<CitaAfectada[]>(`/retrasos/afectadas?groomerId=${groomerId}&sedeId=${sedeId}&llegada=${encodeURIComponent(llegada)}`),
  registrarRetraso: (datos: { groomerId: number; sedeId: number; llegada: string; citaIds: number[] }) =>
    http.post<{ retrasoId: number; programados: number; sinCanal: number[] }>('/retrasos', datos),
  quitarRetraso: (id: number) => http.enviar('DELETE', `/retrasos/${id}`),

  // HU-11 (ADMIN)
  reporteCitas: (desde: string, hasta: string, sedeId?: number) =>
    http.get<Reporte>(`/reportes/citas?${consultaReporte(desde, hasta, sedeId)}`),
  reporteCsv: (desde: string, hasta: string, sedeId?: number) =>
    http.archivo(`/reportes/citas?${consultaReporte(desde, hasta, sedeId)}&formato=csv`),
}

function consultaReporte(desde: string, hasta: string, sedeId?: number) {
  const q = new URLSearchParams({ desde, hasta })
  if (sedeId) q.set('sedeId', String(sedeId))
  return q
}
