package co.petspa.citas;

import static org.assertj.core.api.Assertions.assertThat;

import co.petspa.agenda.dominio.Turno;
import co.petspa.citas.servicio.ProyeccionRetraso;
import co.petspa.citas.servicio.ProyeccionRetraso.Atencion;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Voy tarde: cuánto se corre cada cita cuando un trabajador llega tarde")
class ProyeccionRetrasoTest {

    private static final Turno COMPLETO = turno("14:00", "18:00");
    private static final Turno TARDE = turno("14:40", "18:00");

    @Test
    @DisplayName("Con un solo trabajador se corren la primera cita y las seguidas, hasta que un hueco absorbe el retraso")
    void seArrastraHastaUnHueco() {
        var citas = List.of(cita(1, "14:00", "15:00"), cita(2, "15:00", "16:00"), cita(3, "16:30", "17:00"),
                cita(4, "17:30", "18:00"));
        assertThat(ProyeccionRetraso.retrasos(citas, List.of(COMPLETO), List.of(TARDE)))
                .isEqualTo(Map.of(1L, 40, 2L, 40, 3L, 10));
    }

    @Test
    @DisplayName("Un compañero cubre lo que alcanza: solo se corren las citas sin nadie libre")
    void unCompaneroCubre() {
        var aTiempo = List.of(COMPLETO, COMPLETO);
        var conRetraso = List.of(COMPLETO, TARDE);
        assertThat(ProyeccionRetraso.retrasos(List.of(cita(1, "14:00", "15:00")), aTiempo, conRetraso)).isEmpty();
        assertThat(ProyeccionRetraso.retrasos(List.of(cita(1, "14:00", "15:00"), cita(2, "14:00", "15:00"),
                cita(3, "15:00", "16:00"), cita(4, "15:00", "16:00")), aTiempo, conRetraso))
                .isEqualTo(Map.of(2L, 40, 4L, 40));
    }

    @Test
    @DisplayName("Una cita en atención ocupa a su trabajador, pero no se corre")
    void enAtencion() {
        var citas = List.of(new Atencion(1L, 14 * 60, 15 * 60, true), cita(2, "14:00", "15:00"));
        assertThat(ProyeccionRetraso.retrasos(citas, List.of(COMPLETO, COMPLETO), List.of(COMPLETO, TARDE)))
                .isEqualTo(Map.of(2L, 40));
    }

    @Test
    @DisplayName("La última cita se corre aunque termine después de la hora de salida")
    void pasaDelCierre() {
        assertThat(ProyeccionRetraso.retrasos(List.of(cita(1, "14:00", "18:00")), List.of(COMPLETO), List.of(TARDE)))
                .isEqualTo(Map.of(1L, 40));
    }

    @Test
    @DisplayName("Un cruce que ya existía sin el retraso no se le atribuye a la llegada tarde")
    void sobrecupoPrevio() {
        var citas = List.of(cita(1, "16:00", "17:00"), cita(2, "16:00", "17:00"));
        assertThat(ProyeccionRetraso.retrasos(citas, List.of(COMPLETO), List.of(TARDE))).isEmpty();
    }

    private static Atencion cita(long id, String inicio, String fin) {
        return new Atencion(id, minuto(inicio), minuto(fin), false);
    }

    private static int minuto(String hora) {
        return LocalTime.parse(hora).toSecondOfDay() / 60;
    }

    private static Turno turno(String desde, String hasta) {
        return new Turno(LocalTime.parse(desde), LocalTime.parse(hasta));
    }
}
