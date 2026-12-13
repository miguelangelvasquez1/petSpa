package co.petspa.agenda.servicio;

import java.time.DayOfWeek;
import java.time.format.TextStyle;
import java.util.Locale;

final class Dias {

    private static final Locale ES = Locale.of("es", "CO");

    private Dias() {
    }

    /** "lunes", "martes"… para los mensajes de error. */
    static String nombre(DayOfWeek dia) {
        return dia.getDisplayName(TextStyle.FULL, ES);
    }
}
