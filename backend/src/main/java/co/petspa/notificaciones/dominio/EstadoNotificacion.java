package co.petspa.notificaciones.dominio;

import java.util.Set;

public enum EstadoNotificacion {
    PROGRAMADA, ENVIADA, ENTREGADA, LEIDA, FALLIDA, CANCELADA;

    /** Ya salió del sistema: no se vuelve a programar para la misma cita. */
    public static final Set<EstadoNotificacion> SALIERON = Set.of(ENVIADA, ENTREGADA, LEIDA);

    /**
     * Estados que informa Meta por el webhook: solo aplican a un mensaje ya enviado y solo avanzan
     * (un "delivered" tardío no pisa un "read").
     */
    public boolean avanzaA(EstadoNotificacion otro) {
        if (!SALIERON.contains(this)) {
            return false;
        }
        return otro == FALLIDA || SALIERON.contains(otro) && otro.ordinal() > ordinal();
    }
}
