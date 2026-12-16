package co.petspa.agenda.dominio;

import java.time.LocalTime;
import java.util.List;
import java.util.stream.Stream;

/** Tiempo {@code [desde, hasta)} en que un trabajador está en la sede. */
public record Turno(LocalTime desde, LocalTime hasta) {

    /** Lo que queda del turno al quitarle {@code [inicio, fin)}: nada, un pedazo o dos. */
    public List<Turno> menos(LocalTime inicio, LocalTime fin) {
        return Stream.of(new Turno(desde, inicio.isBefore(hasta) ? inicio : hasta),
                        new Turno(fin.isAfter(desde) ? fin : desde, hasta))
                .filter(t -> t.desde().isBefore(t.hasta())).toList();
    }

    /**
     * Menor número de trabajadores presentes a la vez en {@code [desde, hasta)}. Hay relevo: si uno sale cuando otro
     * entra, el tiempo queda cubierto.
     */
    public static int presentes(List<Turno> turnos, LocalTime desde, LocalTime hasta) {
        // La presencia solo cambia donde empieza o termina un turno: basta mirar el inicio y esos cortes.
        return Stream.concat(Stream.of(desde), turnos.stream()
                        .flatMap(t -> Stream.of(t.desde(), t.hasta()))
                        .filter(c -> c.isAfter(desde) && c.isBefore(hasta)))
                .mapToInt(instante -> (int) turnos.stream()
                        .filter(t -> !t.desde().isAfter(instante) && t.hasta().isAfter(instante)).count())
                .min().orElse(0);
    }
}
