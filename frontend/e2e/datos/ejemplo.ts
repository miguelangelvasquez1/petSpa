// Datos de ejemplo SOLO para las capturas de pantalla (npm run capturas).
// No son valores del negocio: los precios, duraciones y horarios son inventados para que las pantallas
// tengan contenido. Los parámetros pendientes del ERS 4.1 se dejan vacíos («Pendiente»), como en la base real.
import type {
  AgendaDia, Asignacion, Ausencia, CandidatoAviso, Cita, CitaPersonal, Cliente, Condiciones, EstadoCanal, Historial,
  Mascota, Notificacion, Parametro, Perfil, PendienteRecoger, Plantilla, Reporte, Rol, Sede, Servicio, Sesion, Trabajador,
} from '../../src/api/tipos'

/** Instante fijo de las capturas: martes 15 de diciembre de 2026, 9:30 a. m. en Bogotá. */
export const AHORA = '2026-12-15T09:30:00-05:00'
export const HOY = '2026-12-15'

export function sesionDe(rol: Rol): Sesion {
  const usuarios = {
    CLIENTE: { id: 1, email: 'laura.gomez@example.com', rol, nombre: 'Laura Gómez' },
    GROOMER: { id: 21, email: 'camila.rojas@example.com', rol, nombre: 'Camila Rojas' },
    ADMIN: { id: 20, email: 'admin@example.com', rol, nombre: 'Miguel Vásquez' },
  } as const
  return { token: `token-de-ejemplo-${rol}`, expiraEn: '2999-01-01T00:00:00-05:00', usuario: usuarios[rol] }
}

// ---------- Sedes y trabajadores ----------

const semana = (apertura: string, cierre: string, dias: (1 | 2 | 3 | 4 | 5 | 6 | 7)[]) =>
  dias.map((diaSemana) => ({ diaSemana, horaApertura: apertura, horaCierre: cierre }))

export const SEDES: Sede[] = [
  { id: 1, nombre: 'Sede Chapinero', direccion: 'Calle 57 # 9-25, Bogotá', activa: true, horarios: semana('08:00:00', '18:00:00', [1, 2, 3, 4, 5, 6]) },
  { id: 2, nombre: 'Sede Cedritos', direccion: 'Carrera 19 # 146-30, Bogotá', activa: true, horarios: semana('09:00:00', '17:00:00', [2, 3, 4, 5, 6]) },
  { id: 3, nombre: 'Sede Suba', direccion: 'Avenida Suba # 115-40, Bogotá', activa: false, horarios: [] },
]
const sede = (id: number) => {
  const s = SEDES.find((x) => x.id === id)!
  return { id: s.id, nombre: s.nombre, direccion: s.direccion }
}

export const TRABAJADORES: Trabajador[] = [
  { id: 20, nombre: 'Miguel Vásquez', activo: true, email: 'admin@example.com', esAdmin: true },
  { id: 21, nombre: 'Camila Rojas', activo: true, email: 'camila.rojas@example.com', esAdmin: false },
  { id: 22, nombre: 'Julián Herrera', activo: true, email: 'julian.herrera@example.com', esAdmin: false },
  { id: 23, nombre: 'Paola Méndez', activo: false, email: 'paola.mendez@example.com', esAdmin: false },
]

export const ASIGNACIONES: Asignacion[] = [
  ...([1, 2, 3, 4, 5] as const).map((diaSemana) => ({ groomerId: 21, diaSemana, sedeId: 1 })),
  { groomerId: 21, diaSemana: 6, sedeId: 2 },
  ...([2, 3, 4, 5, 6] as const).map((diaSemana) => ({ groomerId: 22, diaSemana, sedeId: 2 })),
  { groomerId: 20, diaSemana: 6, sedeId: 1 },
]

export const AUSENCIAS: Ausencia[] = [
  { id: 1, groomerId: 22, groomerNombre: 'Julián Herrera', fecha: '2026-12-18' },
  { id: 2, groomerId: 21, groomerNombre: 'Camila Rojas', fecha: '2026-12-24' },
]

// ---------- Servicios (valores de ejemplo; null = pendiente) ----------

export const SERVICIOS: Servicio[] = [
  {
    id: 1, nombre: 'Baño completo', descripcion: 'Baño con champú hipoalergénico, secado y cepillado', activo: true,
    tarifas: [
      { tamano: 'PEQUENO', duracionMin: 60, valor: 45000 },
      { tamano: 'MEDIANO', duracionMin: null, valor: null },
      { tamano: 'GRANDE', duracionMin: 120, valor: 75000 },
    ],
  },
  {
    id: 2, nombre: 'Corte de pelo', descripcion: 'Corte según la raza o el estilo que pida el propietario', activo: true,
    tarifas: [
      { tamano: 'PEQUENO', duracionMin: 90, valor: 55000 },
      { tamano: 'MEDIANO', duracionMin: null, valor: null },
      { tamano: 'GRANDE', duracionMin: 150, valor: 90000 },
    ],
  },
  {
    id: 3, nombre: 'Corte de uñas', descripcion: null, activo: true,
    tarifas: [
      { tamano: 'PEQUENO', duracionMin: 15, valor: 15000 },
      { tamano: 'MEDIANO', duracionMin: null, valor: null },
      { tamano: 'GRANDE', duracionMin: 20, valor: 20000 },
    ],
  },
  {
    id: 4, nombre: 'Limpieza de oídos', descripcion: 'Limpieza externa con solución veterinaria', activo: true,
    tarifas: [
      { tamano: 'PEQUENO', duracionMin: null, valor: null },
      { tamano: 'MEDIANO', duracionMin: null, valor: null },
      { tamano: 'GRANDE', duracionMin: null, valor: null },
    ],
  },
  {
    id: 5, nombre: 'Deslanado', descripcion: 'Retiro del subpelo muerto', activo: false,
    tarifas: [
      { tamano: 'PEQUENO', duracionMin: 60, valor: 50000 },
      { tamano: 'MEDIANO', duracionMin: null, valor: null },
      { tamano: 'GRANDE', duracionMin: 120, valor: 95000 },
    ],
  },
]
const servicio = (id: number, tamano: 'PEQUENO' | 'GRANDE' = 'PEQUENO') => {
  const s = SERVICIOS.find((x) => x.id === id)!
  const t = s.tarifas.find((x) => x.tamano === tamano)!
  return { id: s.id, nombre: s.nombre, duracionMin: t.duracionMin ?? 60, valor: t.valor ?? 0 }
}

// ---------- Clientes y mascotas ----------

export const CLIENTES: Cliente[] = [
  { id: 1, nombre: 'Laura Gómez', telefono: '+573001234567', direccion: 'Carrera 7 # 45-10, apto 302', aceptaWhatsapp: true, propietarioComplicado: false, tieneCuenta: true },
  { id: 2, nombre: 'Andrés Rodríguez', telefono: '+573109876543', direccion: null, aceptaWhatsapp: true, propietarioComplicado: true, tieneCuenta: true },
  { id: 3, nombre: 'María Fernanda Torres', telefono: '+573204567890', direccion: 'Calle 140 # 12-35', aceptaWhatsapp: false, propietarioComplicado: false, tieneCuenta: false },
  { id: 4, nombre: 'Carlos Pérez', telefono: '+573157654321', direccion: null, aceptaWhatsapp: true, propietarioComplicado: false, tieneCuenta: true },
  { id: 5, nombre: 'Valentina Castro', telefono: '+573016549870', direccion: 'Transversal 23 # 98-12', aceptaWhatsapp: true, propietarioComplicado: false, tieneCuenta: true },
]

export const PERFIL: Perfil = {
  id: 1, nombre: 'Laura Gómez', telefono: '+573001234567', direccion: 'Carrera 7 # 45-10, apto 302', aceptaWhatsapp: true,
}

/** Con alertas internas: solo se envían al personal (Ley 1581). */
export const MASCOTAS: Mascota[] = [
  {
    id: 11, clienteId: 1, nombre: 'Luna', raza: 'French poodle', tamano: 'PEQUENO', fechaNacimiento: '2021-04-10',
    vacunacionVence: '2027-03-01', desparasitacionVence: '2027-01-20', notas: 'Le dan miedo los secadores ruidosos.',
    tieneFoto: true, tieneCarnet: true, agresiva: false, noAdmitir: false,
  },
  {
    id: 12, clienteId: 1, nombre: 'Rocky', raza: 'Golden retriever', tamano: 'GRANDE', fechaNacimiento: '2019-09-02',
    vacunacionVence: '2026-11-30', desparasitacionVence: null, notas: null,
    tieneFoto: false, tieneCarnet: true, agresiva: true, noAdmitir: false,
  },
  {
    id: 13, clienteId: 1, nombre: 'Canela', raza: 'Schnauzer miniatura', tamano: 'MEDIANO', fechaNacimiento: '2024-02-18',
    vacunacionVence: null, desparasitacionVence: null, notas: 'Alérgica al champú de avena.',
    tieneFoto: false, tieneCarnet: false, agresiva: false, noAdmitir: false,
  },
  {
    id: 14, clienteId: 2, nombre: 'Thor', raza: 'Pastor alemán', tamano: 'GRANDE', fechaNacimiento: '2020-06-15',
    vacunacionVence: '2027-05-10', desparasitacionVence: '2027-02-01', notas: null,
    tieneFoto: false, tieneCarnet: true, agresiva: true, noAdmitir: true,
  },
  {
    id: 15, clienteId: 3, nombre: 'Max', raza: 'Shih tzu', tamano: 'PEQUENO', fechaNacimiento: '2022-11-03',
    vacunacionVence: '2027-08-22', desparasitacionVence: '2027-01-05', notas: null,
    tieneFoto: true, tieneCarnet: false, agresiva: false, noAdmitir: false,
  },
]

/** El cliente nunca recibe `agresiva` ni `noAdmitir`. */
export function mascotaPara(m: Mascota, rol: Rol): Mascota {
  if (rol !== 'CLIENTE') return m
  const { agresiva: _a, noAdmitir: _n, ...publica } = m
  return publica
}

// ---------- Citas ----------

const iso = (fecha: string, hora: string) => `${fecha}T${hora}:00-05:00`

function cita(id: number, mascotaId: number, estado: Cita['estado'], fecha: string, inicio: string, fin: string,
  sedeId: number, servicioIds: number[], extra: Partial<Cita> = {}): Cita {
  const m = MASCOTAS.find((x) => x.id === mascotaId)!
  const servicios = servicioIds.map((s) => servicio(s, m.tamano === 'GRANDE' ? 'GRANDE' : 'PEQUENO'))
  return {
    id, codigo: `PS-${String(id).padStart(5, '0')}`, estado, canal: 'EN_LINEA', mascota: { id: m.id, nombre: m.nombre },
    sede: sede(sedeId), inicio: iso(fecha, inicio), fin: iso(fecha, fin), horaEstimadaRecogida: iso(fecha, fin),
    valorTotal: servicios.reduce((t, s) => t + s.valor, 0), indicaciones: null, servicios, ...extra,
  }
}

/** Citas de Laura Gómez (cliente 1). */
export const CITAS: Cita[] = [
  cita(101, 11, 'CONFIRMADA', '2026-12-18', '10:00', '11:30', 1, [1, 3], {
    indicaciones: 'Corte corto en las patas y dejarle la cola larga. Moña rosada, por favor.',
  }),
  cita(102, 12, 'CONFIRMADA', '2026-12-22', '08:00', '10:20', 2, [1, 3]),
  cita(106, 13, 'EN_ATENCION', HOY, '08:30', '10:30', 1, [2], { canal: 'WHATSAPP' }),
  cita(103, 13, 'ENTREGADA', '2026-12-01', '09:00', '10:30', 1, [2]),
  cita(104, 11, 'CANCELADA', '2026-11-20', '14:00', '15:00', 2, [1]),
  cita(105, 12, 'NO_ASISTIO', '2026-11-05', '11:00', '13:00', 1, [1]),
]

function citaPersonal(c: Cita, clienteId: number, extra: Partial<CitaPersonal> = {}): CitaPersonal {
  const m = MASCOTAS.find((x) => x.id === c.mascota.id)!
  const cl = CLIENTES.find((x) => x.id === clienteId)!
  const vencida = (f: string | null) => f !== null && f < c.inicio.slice(0, 10)
  return {
    ...c,
    cliente: { id: cl.id, nombre: cl.nombre, telefono: cl.telefono, propietarioComplicado: cl.propietarioComplicado },
    mascota: {
      id: m.id, nombre: m.nombre, raza: m.raza, tamano: m.tamano, fechaNacimiento: m.fechaNacimiento, notas: m.notas,
      tieneFoto: m.tieneFoto, vacunacionVence: m.vacunacionVence, vacunacionVencida: vencida(m.vacunacionVence),
      desparasitacionVence: m.desparasitacionVence, desparasitacionVencida: vencida(m.desparasitacionVence),
      agresiva: !!m.agresiva, noAdmitir: !!m.noAdmitir,
    },
    groomer: null, horaLlegada: null, horaLista: null, horaEntrega: null, motivoCancelacion: null, llegadaTarde: null,
    avisosFallidos: [],
    ...extra,
  }
}

/** Agenda del día (la misma para cualquier fecha que se consulte). */
export const AGENDA: CitaPersonal[] = [
  citaPersonal(cita(201, 15, 'ENTREGADA', HOY, '08:00', '09:00', 1, [1], { canal: 'LOCAL' }), 3, {
    groomer: { id: 21, nombre: 'Camila Rojas' }, horaLlegada: iso(HOY, '07:55'), horaLista: iso(HOY, '08:50'), horaEntrega: iso(HOY, '09:05'),
  }),
  citaPersonal(CITAS.find((c) => c.id === 106)!, 1, {
    groomer: { id: 21, nombre: 'Camila Rojas' }, horaLlegada: iso(HOY, '08:25'),
  }),
  citaPersonal(cita(202, 14, 'RECIBIDA', HOY, '09:00', '11:00', 1, [1]), 2, {
    horaLlegada: iso(HOY, '09:10'), llegadaTarde: null,
    avisosFallidos: [{ id: 501, tipo: 'CONFIRMACION', error: 'El número no tiene WhatsApp' }],
  }),
  citaPersonal(cita(203, 12, 'LISTA_PARA_RECOGER', HOY, '07:30', '09:30', 1, [1], { canal: 'WHATSAPP' }), 1, {
    groomer: { id: 22, nombre: 'Julián Herrera' }, horaLlegada: iso(HOY, '07:30'), horaLista: iso(HOY, '09:15'),
  }),
  citaPersonal(cita(204, 11, 'CANCELADA', HOY, '11:00', '12:30', 1, [1, 3]), 1, {
    motivoCancelacion: 'La mascota amaneció enferma.',
  }),
  citaPersonal(cita(205, 15, 'CONFIRMADA', HOY, '14:00', '15:30', 1, [2], { indicaciones: 'Solo rebajar, no rapar.' }), 3),
  citaPersonal(cita(206, 11, 'CONFIRMADA', HOY, '15:30', '16:45', 2, [1, 3]), 1),
].sort((a, b) => a.inicio.localeCompare(b.inicio))

export const agendaDe = (fecha: string, sedeId: number | null): AgendaDia => ({
  fecha, sedeId, citas: AGENDA.filter((c) => sedeId === null || c.sede.id === sedeId),
})

export const PENDIENTES_RECOGER: PendienteRecoger[] = [
  {
    id: 203, codigo: 'PS-00203', mascota: { id: 12, nombre: 'Rocky' },
    cliente: { id: 1, nombre: 'Laura Gómez', telefono: '+573001234567', propietarioComplicado: false },
    sede: sede(1), horaLista: iso(HOY, '09:15'), minutosEsperando: 15, venceEn: null, plazoVencido: null,
  },
]

export const AVISOS_CITA: Notificacion[] = [
  { id: 501, tipo: 'CONFIRMACION', canal: 'WHATSAPP', estado: 'FALLIDA', programadaPara: iso('2026-12-10', '16:20'), enviadaEn: null, intentos: 3, error: 'El número no tiene WhatsApp' },
  { id: 502, tipo: 'RECORDATORIO', canal: 'WHATSAPP', estado: 'CANCELADA', programadaPara: iso('2026-12-14', '09:00'), enviadaEn: null, intentos: 0, error: null },
  { id: 503, tipo: 'MASCOTA_LISTA', canal: 'WHATSAPP', estado: 'PROGRAMADA', programadaPara: iso(HOY, '11:00'), enviadaEn: null, intentos: 0, error: null },
]

export const CANDIDATOS_AVISO: CandidatoAviso[] = [
  { citaId: 205, codigo: 'PS-00205', inicio: iso(HOY, '14:00'), mascota: 'Max', cliente: 'María Fernanda Torres', telefono: '+573204567890', yaAvisado: false, tieneCanal: false },
  { citaId: 206, codigo: 'PS-00206', inicio: iso(HOY, '15:30'), mascota: 'Luna', cliente: 'Laura Gómez', telefono: '+573001234567', yaAvisado: true, tieneCanal: true },
  { citaId: 207, codigo: 'PS-00207', inicio: iso(HOY, '16:00'), mascota: 'Lola', cliente: 'Valentina Castro', telefono: '+573016549870', yaAvisado: false, tieneCanal: true },
]

export const HISTORIAL = (mascotaId: number): Historial => ({
  mascotaId,
  citas: [
    {
      id: 103, codigo: 'PS-00103', estado: 'ENTREGADA', inicio: iso('2026-12-01', '09:00'), sede: sede(1),
      groomer: { id: 21, nombre: 'Camila Rojas' }, servicios: [servicio(2)], valorTotal: 55000,
      indicaciones: 'Corte tipo cachorro.', motivoCancelacion: null,
      observaciones: [{ id: 1, citaId: 103, texto: 'Se portó muy bien. Tiene un nudo detrás de la oreja izquierda.', autor: 'Camila Rojas', fecha: iso('2026-12-01', '10:25') }],
    },
    {
      id: 104, codigo: 'PS-00104', estado: 'CANCELADA', inicio: iso('2026-11-20', '14:00'), sede: sede(2), groomer: null,
      servicios: [servicio(1)], valorTotal: 45000, indicaciones: null, motivoCancelacion: 'Viaje del propietario.', observaciones: [],
    },
  ],
  observacionesGenerales: [
    { id: 2, citaId: null, texto: 'Prefiere que la atienda siempre la misma persona.', autor: 'Julián Herrera', fecha: iso('2026-10-14', '15:00') },
  ],
  cambiosAlerta: [
    { alerta: 'AGRESIVA', etiqueta: 'Agresiva', activa: true, autor: 'Camila Rojas', fecha: iso('2026-09-03', '11:10') },
  ],
})

// ---------- Disponibilidad ----------

export const DIAS_CON_CUPO = ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-21', '2026-12-22', '2026-12-23']
export const franjasDe = (fecha: string) =>
  ['08:00', '08:30', '09:00', '10:30', '11:00', '14:00', '14:30', '15:30'].map((h) => iso(fecha, h))

// ---------- Configuración ----------

/** Igual que la migración V3: los pendientes del ERS 4.1 sin valor. */
export const PARAMETROS: Parametro[] = [
  { clave: 'ZONA_HORARIA', valor: 'America/Bogota', tipo: 'TEXTO', editable: false, pendiente: false, descripcion: 'Zona horaria del negocio' },
  { clave: 'ANTICIPACION_MINIMA_MIN', valor: '30', tipo: 'ENTERO', editable: true, pendiente: false, descripcion: 'Minutos mínimos entre ahora y el inicio de una cita que el cliente reserva en línea' },
  { clave: 'DIAS_VISIBLES', valor: '14', tipo: 'ENTERO', editable: true, pendiente: false, descripcion: 'Días hacia adelante (hoy incluido) que ve el cliente al agendar' },
  { clave: 'TOLERANCIA_LLEGADA_MIN', valor: null, tipo: 'ENTERO', editable: true, pendiente: true, descripcion: 'Minutos de tolerancia para llegar después de la hora de la cita' },
  { clave: 'PLAZO_RECOGIDA_MIN', valor: null, tipo: 'ENTERO', editable: true, pendiente: true, descripcion: 'Minutos para recoger a la mascota después del aviso de lista; al vencer se envía el segundo aviso' },
  { clave: 'ANTICIPACION_CANCELAR_H', valor: null, tipo: 'ENTERO', editable: true, pendiente: true, descripcion: 'Horas de anticipación con que el cliente puede cancelar o reprogramar en línea' },
  { clave: 'ANTICIPACION_RECORDATORIO_H', valor: null, tipo: 'ENTERO', editable: true, pendiente: true, descripcion: 'Horas antes de la cita en que se envía el recordatorio' },
  { clave: 'CARNET_BLOQUEA_AGENDA', valor: null, tipo: 'BOOLEANO', editable: true, pendiente: true, descripcion: 'Si el carnet de vacunación vencido impide agendar' },
]

export const CONDICIONES: Condiciones = { toleranciaLlegadaMin: null, plazoRecogidaMin: null, anticipacionCancelarH: null }

const variable = (posicion: number, nombre: string, descripcion: string) => ({ posicion, nombre, descripcion })
export const PLANTILLAS: Plantilla[] = [
  {
    tipo: 'CONFIRMACION', nombreMeta: 'petspa_confirmacion', idioma: 'es', estadoMeta: 'VIGENTE',
    texto: 'Hola. La cita de {{1}} ({{2}}) quedó confirmada en {{3}} el {{4}}. Llega a las {{5}}, la hora estimada de recogida es {{6}} y la tolerancia de llegada es de {{7}} minutos. Código de la cita: {{8}}.',
    variables: [variable(1, 'MASCOTA', 'Nombre de la mascota'), variable(2, 'SERVICIOS', 'Servicios'), variable(3, 'SEDE', 'Sede'),
      variable(4, 'FECHA', 'Fecha'), variable(5, 'HORA', 'Hora de llegada'), variable(6, 'RECOGIDA', 'Hora estimada de recogida'),
      variable(7, 'TOLERANCIA', 'Tolerancia de llegada'), variable(8, 'CODIGO', 'Código de la cita')],
  },
  {
    tipo: 'RECORDATORIO', nombreMeta: 'petspa_recordatorio', idioma: 'es', estadoMeta: 'EN_REVISION',
    texto: 'Te recordamos la cita de {{1}} ({{2}}) en {{3}} el {{4}} a las {{5}}, con recogida estimada a las {{6}} y tolerancia de llegada de {{7}} minutos.',
    variables: [variable(1, 'MASCOTA', 'Nombre de la mascota'), variable(2, 'SERVICIOS', 'Servicios'), variable(3, 'SEDE', 'Sede'),
      variable(4, 'FECHA', 'Fecha'), variable(5, 'HORA', 'Hora de llegada'), variable(6, 'RECOGIDA', 'Hora estimada de recogida'),
      variable(7, 'TOLERANCIA', 'Tolerancia de llegada')],
  },
  {
    tipo: 'MASCOTA_LISTA', nombreMeta: 'petspa_mascota_lista', idioma: 'es', estadoMeta: 'BORRADOR',
    texto: '{{1}} ya está lista para recoger en {{2}}. Tienes {{3}} minutos para recogerla.',
    variables: [variable(1, 'MASCOTA', 'Nombre de la mascota'), variable(2, 'SEDE', 'Sede'), variable(3, 'PLAZO', 'Plazo de recogida')],
  },
  {
    tipo: 'SEGUNDO_AVISO', nombreMeta: 'petspa_segundo_aviso', idioma: 'es', estadoMeta: 'RECHAZADA',
    texto: '{{1}} te sigue esperando en {{2}}. Por favor, recógela lo antes posible.',
    variables: [variable(1, 'MASCOTA', 'Nombre de la mascota'), variable(2, 'SEDE', 'Sede')],
  },
  {
    tipo: 'ADELANTAR_CITA', nombreMeta: 'petspa_adelantar_cita', idioma: 'es', estadoMeta: 'BORRADOR',
    texto: 'Hola. Para la cita de {{1}}: se liberó un espacio en {{2}} el {{3}} a las {{4}}, por si quieres adelantarla. Escríbenos por este medio.',
    variables: [variable(1, 'MASCOTA', 'Nombre de la mascota'), variable(2, 'SEDE', 'Sede'), variable(3, 'FECHA', 'Fecha'), variable(4, 'HORA', 'Hora')],
  },
  {
    tipo: 'RETRASO', nombreMeta: 'petspa_retraso', idioma: 'es', estadoMeta: 'BORRADOR',
    texto: 'Hola. En {{2}} vamos con un retraso de unos {{4}} minutos: la cita de {{1}} de las {{3}} podría empezar un poco más tarde. Gracias por tu paciencia.',
    variables: [variable(1, 'MASCOTA', 'Nombre de la mascota'), variable(2, 'SEDE', 'Sede'), variable(3, 'HORA', 'Hora'), variable(4, 'MINUTOS', 'Minutos de retraso')],
  },
]

export const ESTADO_CANAL: EstadoCanal = {
  canal: 'CLOUD_API', conexion: 'CONECTADO', detalle: 'Número de prueba de Meta (+1 555 0100). Solo envía a números verificados.',
}

// ---------- Reporte ----------

const totales = (citas: number, atendidas: number, enCurso: number, canceladas: number, noAsistio: number, ingresos: number, porRealizar: number) =>
  ({ citas, atendidas, enCurso, canceladas, noAsistio, ingresosEstimados: ingresos, ingresosPorRealizar: porRealizar })

export const reporteDe = (desde: string, hasta: string, sedeId: number | null): Reporte => ({
  desde, hasta, sedeId,
  totales: totales(86, 64, 9, 8, 5, 3_910_000, 620_000),
  porEstado: [
    { estado: 'ENTREGADA', citas: 64, valor: 3_910_000 },
    { estado: 'CONFIRMADA', citas: 6, valor: 410_000 },
    { estado: 'EN_ATENCION', citas: 2, valor: 145_000 },
    { estado: 'LISTA_PARA_RECOGER', citas: 1, valor: 65_000 },
    { estado: 'CANCELADA', citas: 8, valor: 0 },
    { estado: 'NO_ASISTIO', citas: 5, valor: 0 },
  ],
  porSede: [
    { id: 1, nombre: 'Sede Chapinero', totales: totales(52, 40, 6, 4, 2, 2_450_000, 400_000) },
    { id: 2, nombre: 'Sede Cedritos', totales: totales(34, 24, 3, 4, 3, 1_460_000, 220_000) },
  ],
  porTrabajador: [
    { id: 21, nombre: 'Camila Rojas', totales: totales(41, 35, 4, 0, 0, 2_120_000, 300_000) },
    { id: 22, nombre: 'Julián Herrera', totales: totales(27, 23, 3, 0, 0, 1_420_000, 220_000) },
    { id: 20, nombre: 'Miguel Vásquez', totales: totales(7, 6, 1, 0, 0, 370_000, 100_000) },
  ],
})

/** Ilustración simple en SVG para la foto y el carnet. */
export const IMAGEN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
<rect width="400" height="400" fill="#f5e6f0"/>
<g fill="#8b3a62">
<ellipse cx="200" cy="250" rx="75" ry="62"/>
<ellipse cx="118" cy="168" rx="28" ry="38"/><ellipse cx="170" cy="128" rx="28" ry="38"/>
<ellipse cx="230" cy="128" rx="28" ry="38"/><ellipse cx="282" cy="168" rx="28" ry="38"/>
</g></svg>`
