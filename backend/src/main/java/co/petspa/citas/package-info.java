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
 * (consulta e indicaciones). El cliente reserva con 30 min de anticipación como mínimo y ve 14 días
 * ({@code petspa.agenda.*}). Estados, reprogramación y cancelación: Sprint 3.
 */
package co.petspa.citas;
