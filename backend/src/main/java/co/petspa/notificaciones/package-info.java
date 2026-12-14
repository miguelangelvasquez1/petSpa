/**
 * Módulo notificaciones: outbox, plantillas, CanalMensajeria (WhatsApp Cloud API, wa.me, log) y webhook
 * (REQ-8, REQ-21, REQ-23, REQ-27; HU-9, HU-12, HU-14, HU-15).
 *
 * <ul>
 * <li>{@code ProgramadorAvisos} escucha {@code CitaEvento} y escribe en la tabla {@code notificacion} en la misma
 * transacción: CONFIRMACION al reservar o reprogramar, RECORDATORIO ANTICIPACION_RECORDATORIO_H horas antes,
 * MASCOTA_LISTA al pasar a LISTA_PARA_RECOGER y SEGUNDO_AVISO al vencer PLAZO_RECOGIDA_MIN. Cancelar, no asistir o
 * entregar cancela los pendientes. Si cambia un parámetro, recalcula los pendientes.</li>
 * <li>{@code DespachadorAvisos} envía lo vencido cuando el cron llama a {@code POST /internal/tareas/ejecutar}
 * ({@code X-Cron-Token}): hasta 3 intentos con espera creciente; si el WhatsApp falla del todo, se programa el mismo
 * aviso por correo y la agenda del día lo muestra (vía {@code AvisosDeCita}) para enviarlo con el enlace wa.me.</li>
 * <li>{@code CanalMensajeria}: CLOUD_API (Meta; solo plantillas VIGENTE), MANUAL o LOG, según
 * {@code petspa.whatsapp.canal}. Las credenciales están en variables de entorno, nunca en la base de datos.</li>
 * <li>Webhook {@code /webhooks/whatsapp}: verificación (verify token) y estados de entrega firmados con el
 * App Secret.</li>
 * <li>HU-14 ({@code AvisosAgendados}): ADELANTAR_CITA ofrece la franja de una cita cancelada o con inasistencia y RETRASO
 * informa los minutos de retraso, a las citas confirmadas posteriores del mismo día y sede. La notificación guarda la
 * cita de origen y los minutos; sale por el outbox como las demás.</li>
 * </ul>
 */
package co.petspa.notificaciones;
