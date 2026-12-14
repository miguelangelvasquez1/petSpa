package co.petspa.citas.dominio;

import java.util.Set;

/** Estados de la cita. Las transiciones se implementan en el Sprint 3 (HU-8). */
public enum EstadoCita {
    CONFIRMADA, RECIBIDA, EN_ATENCION, LISTA_PARA_RECOGER, ENTREGADA, CANCELADA, NO_ASISTIO;

    /** Estados que no ocupan cupo: liberan la franja. */
    public static final Set<EstadoCita> LIBERAN_CUPO = Set.of(CANCELADA, NO_ASISTIO);
}
