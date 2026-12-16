/**
 * Módulo agenda: sedes, horario de atención por sede, asignación semanal de trabajadores a sedes,
 * ausencias y cálculo de disponibilidad por capacidad (REQ-3, REQ-4, REQ-13, REQ-15; HU-4, HU-5).
 *
 * <p>Modelo (cambio de alcance del 02/12/2026):
 * <ul>
 *   <li>{@code sede}: nombre, dirección, activa.</li>
 *   <li>{@code horario_sede}: sede, día de la semana (1 = lunes … 7 = domingo), hora de apertura y cierre.
 *       Los días sin fila son días en que la sede no atiende. No existe horario por trabajador.</li>
 *   <li>{@code asignacion_trabajador}: un tramo de trabajador (groomer), día de la semana, sede y horas. Sin horas es
 *       todo el horario de la sede. Un trabajador puede tener varios tramos el mismo día (mañana en una sede, tarde en
 *       otra) siempre que no se crucen. Solo se asigna a una sede que atiende ese día y dentro de su horario.</li>
 *   <li>{@code ausencia}: trabajador, rango de fechas y horas opcionales que aplican a cada día (sin horas, días
 *       completos). Reduce la capacidad solo en esas fechas y horas, en la sede donde esté.</li>
 * </ul>
 *
 * <p>Regla de capacidad: capacidad(sede, fecha, hora) = trabajadores que están en la sede a esa hora según sus tramos,
 * menos los ausentes en esa fecha. Una franja [inicio, inicio + duración) está disponible si en cada intervalo de
 * 30 min el número de citas activas de la sede es menor que la capacidad. Hay relevo: una cita puede empezar con un
 * trabajador y terminar con otro. El cliente no elige trabajador; los días sin capacidad no se ofrecen.
 *
 * <p>Implementado en el Sprint 2 (migración V2). {@code CapacidadServicio} expone la capacidad y el horario de una
 * sede en una fecha para el cálculo de disponibilidad del módulo citas. Los trabajadores los crea el ADMIN
 * ({@code POST /groomers}); si el correo ya es de un ADMIN, se le agrega el perfil de trabajador.
 */
package co.petspa.agenda;
