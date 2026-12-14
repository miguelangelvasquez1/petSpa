package co.petspa.citas.servicio;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Regla de disponibilidad por capacidad (HU-5). Las franjas empiezan cada 30 min desde la apertura y deben terminar
 * a más tardar al cierre. Una franja [inicio, inicio + duración) está disponible si en cada tramo de 30 min las citas
 * que ocupan cupo son menos que la capacidad. Todo en hora local del negocio.
 */
public final class CalculoFranjas {

    public static final int PASO_MIN = 30;

    public record Ocupacion(LocalDateTime inicio, LocalDateTime fin) {
    }

    private CalculoFranjas() {
    }

    public static List<LocalDateTime> franjas(LocalDate fecha, LocalTime apertura, LocalTime cierre, int duracionMin,
            int capacidad, List<Ocupacion> citas, LocalDateTime noAntesDe) {
        List<LocalDateTime> libres = new ArrayList<>();
        if (capacidad <= 0 || duracionMin <= 0) {
            return libres;
        }
        LocalDateTime limite = fecha.atTime(cierre);
        for (LocalDateTime t = fecha.atTime(apertura); !t.plusMinutes(duracionMin).isAfter(limite);
                t = t.plusMinutes(PASO_MIN)) {
            if (!t.isBefore(noAntesDe) && cabe(t, t.plusMinutes(duracionMin), capacidad, citas)) {
                libres.add(t);
            }
        }
        return libres;
    }

    private static boolean cabe(LocalDateTime inicio, LocalDateTime fin, int capacidad, List<Ocupacion> citas) {
        for (LocalDateTime a = inicio; a.isBefore(fin); a = a.plusMinutes(PASO_MIN)) {
            LocalDateTime desde = a;
            LocalDateTime hasta = a.plusMinutes(PASO_MIN).isAfter(fin) ? fin : a.plusMinutes(PASO_MIN);
            long ocupadas = citas.stream().filter(c -> c.inicio().isBefore(hasta) && c.fin().isAfter(desde)).count();
            if (ocupadas >= capacidad) {
                return false;
            }
        }
        return true;
    }
}
