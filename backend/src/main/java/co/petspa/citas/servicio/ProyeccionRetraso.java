package co.petspa.citas.servicio;

import co.petspa.agenda.dominio.Turno;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/**
 * Cuánto se corre cada cita del día cuando un trabajador llega tarde. Se atienden en orden de hora y cada una empieza
 * en cuanto hay un trabajador libre durante todo el servicio (con relevo, como en {@link CalculoFranjas}); por eso un
 * retraso pasa a las citas siguientes hasta que un hueco o un compañero lo absorben. Todo en minutos desde la
 * medianoche.
 */
public final class ProyeccionRetraso {

    /** {@code fija}: ya empezó o terminó; ocupa su tiempo, pero no se corre. */
    public record Atencion(Long id, int inicio, int fin, boolean fija) {
    }

    private record Tiempo(int desde, int hasta) {

        boolean cubre(int instante) {
            return desde <= instante && instante < hasta;
        }
    }

    private ProyeccionRetraso() {
    }

    /** Minutos de retraso de cada cita que empezaría más tarde por culpa de la llegada tarde. Las demás no aparecen. */
    public static Map<Long, Integer> retrasos(List<Atencion> citas, List<Turno> aTiempo, List<Turno> conRetraso) {
        Map<Long, Integer> normal = inicios(citas, aTiempo);
        Map<Long, Integer> tarde = inicios(citas, conRetraso);
        Map<Long, Integer> retrasos = new HashMap<>();
        for (Atencion c : citas) {
            if (!c.fija() && tarde.get(c.id()) > normal.get(c.id())) {
                retrasos.put(c.id(), tarde.get(c.id()) - c.inicio());
            }
        }
        return retrasos;
    }

    private static Map<Long, Integer> inicios(List<Atencion> citas, List<Turno> turnos) {
        // Quien cierra la jornada termina lo que se corrió, aunque pase la hora de salida.
        LocalTime cierre = turnos.stream().map(Turno::hasta).max(Comparator.naturalOrder()).orElse(LocalTime.MIN);
        List<Tiempo> presentes = turnos.stream().map(t -> new Tiempo(minuto(t.desde()),
                t.hasta().equals(cierre) ? Integer.MAX_VALUE : minuto(t.hasta()))).toList();
        List<Tiempo> ocupados = new ArrayList<>();
        citas.stream().filter(Atencion::fija).forEach(c -> ocupados.add(new Tiempo(c.inicio(), c.fin())));
        Map<Long, Integer> inicios = new HashMap<>();
        List<Atencion> porAtender = citas.stream().filter(c -> !c.fija())
                .sorted(Comparator.comparingInt(Atencion::inicio).thenComparing(Atencion::id)).toList();
        for (Atencion c : porAtender) {
            int inicio = primerHueco(c, presentes, ocupados);
            inicios.put(c.id(), inicio);
            ocupados.add(new Tiempo(inicio, inicio + c.fin() - c.inicio()));
        }
        return inicios;
    }

    /** Un hueco solo puede empezar a la hora de la cita, cuando entra un trabajador o cuando se desocupa otro. */
    private static int primerHueco(Atencion c, List<Tiempo> presentes, List<Tiempo> ocupados) {
        TreeSet<Integer> candidatos = new TreeSet<>();
        candidatos.add(c.inicio());
        presentes.forEach(p -> candidatos.add(p.desde()));
        ocupados.forEach(o -> candidatos.add(o.hasta()));
        return candidatos.tailSet(c.inicio()).stream()
                .filter(t -> cabe(t, t + c.fin() - c.inicio(), presentes, ocupados)).findFirst().orElse(c.inicio());
    }

    private static boolean cabe(int inicio, int fin, List<Tiempo> presentes, List<Tiempo> ocupados) {
        // Lo libre solo disminuye cuando sale un trabajador o empieza otra cita: basta mirar el inicio y esos cortes.
        TreeSet<Integer> cortes = new TreeSet<>();
        cortes.add(inicio);
        presentes.forEach(p -> cortes.add(p.hasta()));
        ocupados.forEach(o -> cortes.add(o.desde()));
        return cortes.subSet(inicio, fin).stream().allMatch(x -> ocupados.stream().filter(o -> o.cubre(x)).count()
                < presentes.stream().filter(p -> p.cubre(x)).count());
    }

    private static int minuto(LocalTime hora) {
        return hora.toSecondOfDay() / 60;
    }
}
