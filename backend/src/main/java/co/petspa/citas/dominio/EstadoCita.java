package co.petspa.citas.dominio;

import java.util.Map;
import java.util.Set;

/**
 * Estados de la cita y sus transiciones (HU-8, HU-17). Cualquier otra combinación responde 409 TRANSICION_INVALIDA.
 * CONFIRMADA → CONFIRMADA (reprogramar) no es una transición de estado: la hace {@code Cita#reprogramar}.
 */
public enum EstadoCita {
    CONFIRMADA, RECIBIDA, EN_ATENCION, LISTA_PARA_RECOGER, ENTREGADA, CANCELADA, NO_ASISTIO;

    /** Estados que no ocupan cupo: liberan la franja. */
    public static final Set<EstadoCita> LIBERAN_CUPO = Set.of(CANCELADA, NO_ASISTIO);

    private static final Map<EstadoCita, Set<EstadoCita>> SIGUIENTES = Map.of(
            CONFIRMADA, Set.of(RECIBIDA, CANCELADA, NO_ASISTIO),
            RECIBIDA, Set.of(EN_ATENCION),
            EN_ATENCION, Set.of(LISTA_PARA_RECOGER),
            LISTA_PARA_RECOGER, Set.of(ENTREGADA));

    public boolean puedePasarA(EstadoCita destino) {
        return SIGUIENTES.getOrDefault(this, Set.of()).contains(destino);
    }
}
