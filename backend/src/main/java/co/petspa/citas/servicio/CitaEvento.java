package co.petspa.citas.servicio;

/**
 * Hecho de una cita que dispara avisos. Se publica dentro de la transacción de la cita: el módulo notificaciones
 * escribe en el outbox en esa misma transacción, así que el aviso existe si y solo si el cambio se guardó.
 */
public record CitaEvento(Long citaId, Tipo tipo) {

    public enum Tipo {
        RESERVADA, REPROGRAMADA, CANCELADA, NO_ASISTIO, LISTA_PARA_RECOGER, ENTREGADA
    }
}
