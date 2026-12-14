/**
 * Módulo citas: reserva, reprogramación, cancelación, máquina de estados, check-in y recogidas
 * (REQ-5, REQ-6, REQ-7, REQ-13, REQ-14, REQ-20, REQ-21).
 *
 * <p>Una cita se reserva en una <b>sede</b> ({@code cita.sede_id}, obligatorio) y no con un trabajador:
 * {@code cita.groomer_id} es opcional y se llena con el trabajador que la atiende al pasar a EN_ATENCION.
 *
 * <p>Concurrencia: la restricción {@code EXCLUDE} por groomer ya no aplica. Al reservar o reprogramar se toma
 * un bloqueo transaccional por (sede, fecha) ({@code pg_advisory_xact_lock}), se vuelve a verificar la
 * capacidad de la franja y, si ya está llena, se responde 409 FRANJA_NO_DISPONIBLE.
 *
 * <p>Sprint 2: {@code CalculoFranjas} (regla pura de franjas por capacidad), {@code DisponibilidadServicio},
 * {@code ReservaServicio} (reserva en línea y por el personal con canal WHATSAPP o LOCAL) y {@code ConsultaCitas}
 * (consulta e indicaciones). La anticipación mínima y los días visibles del cliente son parámetros
 * (ANTICIPACION_MINIMA_MIN, DIAS_VISIBLES).
 *
 * <p>Sprint 3:
 * <ul>
 * <li>HU-7: {@code ReservaServicio#reprogramar} y {@code #cancelar}. El cliente necesita ANTICIPACION_CANCELAR_H
 * (si falta: 422 PARAMETRO_PENDIENTE; fuera de plazo: 422 FUERA_DE_PLAZO_CANCELACION); el personal no.
 * {@code GET /citas/{id}/disponibilidad} ofrece franjas sin contar la propia cita.</li>
 * <li>HU-8 y HU-17: {@code AgendaServicio}. {@code GET /agenda} (por defecto la sede donde trabaja quien consulta),
 * {@code GET /citas/buscar?q=} (código, mascota, propietario o celular), {@code GET /citas/{id}/ficha} y
 * {@code POST /citas/{id}/transiciones}. Las respuestas llevan alertas internas: solo personal.</li>
 * <li>Cada cambio que genera avisos publica {@code CitaEvento}; el módulo notificaciones lo escucha.</li>
 * </ul>
 *
 * <p>Sprint 4:
 * <ul>
 * <li>HU-10 y HU-18: {@code HistorialServicio}. {@code GET /mascotas/{id}/historial} (citas no confirmadas, de la más
 * reciente a la más antigua, con observaciones y cambios de alerta) y {@code POST /mascotas/{id}/observaciones}
 * (de una cita, solo si ya empezó la atención). Las alertas se marcan en el módulo clientes y quedan en
 * {@code cambio_alerta} con fecha y autor. Solo personal.</li>
 * <li>HU-13: {@code GET /citas/pendientes-recoger}: minutos desde que quedó lista y plazo vencido según
 * PLAZO_RECOGIDA_MIN (nulo si está pendiente). La entrega va por {@code POST /citas/{id}/transiciones}.</li>
 * </ul>
 */
package co.petspa.citas;
