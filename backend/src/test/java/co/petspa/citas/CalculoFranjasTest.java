package co.petspa.citas;

import static org.assertj.core.api.Assertions.assertThat;

import co.petspa.agenda.dominio.Turno;
import co.petspa.citas.servicio.CalculoFranjas;
import co.petspa.citas.servicio.CalculoFranjas.Ocupacion;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** CP-8: regla de franjas por capacidad. Horario ficticio de 08:00 a 12:00. */
@DisplayName("CP-8: franjas disponibles por horario, duración y capacidad")
class CalculoFranjasTest {

    private static final LocalDate DIA = LocalDate.of(2027, 1, 18);

    @ParameterizedTest(name = "{0}")
    @CsvSource(delimiter = ';', textBlock = """
            Sin citas, 60 min: cabe hasta las 11:00            ; 60  ; 2 ; ''                      ; 07:00 ; 08:00 08:30 09:00 09:30 10:00 10:30 11:00
            Duración de 2 h: la última franja es a las 10:00    ; 120 ; 1 ; ''                      ; 07:00 ; 08:00 08:30 09:00 09:30 10:00
            Capacidad 2 con 2 citas a las 10:00: no se ofrece   ; 60  ; 2 ; 10:00-11:00 10:00-11:00 ; 07:00 ; 08:00 08:30 09:00 11:00
            Capacidad 2 con 1 cita a las 10:00: sí se ofrece    ; 60  ; 2 ; 10:00-11:00             ; 07:00 ; 08:00 08:30 09:00 09:30 10:00 10:30 11:00
            Una cita larga bloquea las franjas que se cruzan    ; 60  ; 1 ; 09:00-11:00             ; 07:00 ; 08:00 11:00
            Duración no múltiplo de 30 también se cruza          ; 45  ; 1 ; 08:00-08:45             ; 07:00 ; 09:00 09:30 10:00 10:30 11:00
            Antes de la hora mínima no se ofrece                ; 60  ; 1 ; ''                      ; 09:10 ; 09:30 10:00 10:30 11:00
            Sin capacidad (sin trabajadores) no hay franjas     ; 60  ; 0 ; ''                      ; 07:00 ; ''
            """)
    void franjas(String caso, int duracion, int capacidad, String citas, String noAntesDe, String esperadas) {
        List<Ocupacion> ocupadas = Arrays.stream(citas.split(" ")).filter(c -> !c.isBlank()).map(c -> {
            String[] partes = c.split("-");
            return new Ocupacion(DIA.atTime(LocalTime.parse(partes[0])), DIA.atTime(LocalTime.parse(partes[1])));
        }).toList();
        List<LocalDateTime> resultado = CalculoFranjas.franjas(DIA, LocalTime.of(8, 0), LocalTime.of(12, 0), duracion,
                Collections.nCopies(capacidad, new Turno(LocalTime.of(8, 0), LocalTime.of(12, 0))), ocupadas,
                DIA.atTime(LocalTime.parse(noAntesDe)));
        List<LocalDateTime> esperado = Arrays.stream(esperadas.split(" ")).filter(h -> !h.isBlank())
                .map(h -> DIA.atTime(LocalTime.parse(h))).toList();
        assertThat(resultado).as(caso).isEqualTo(esperado);
    }

    @Test
    @DisplayName("Con relevo la cita puede pasar de un trabajador a otro; un hueco entre turnos no se ofrece")
    void turnos() {
        Turno manana = new Turno(LocalTime.of(8, 0), LocalTime.of(10, 0));
        assertThat(horas(List.of(manana, new Turno(LocalTime.of(10, 0), LocalTime.of(12, 0)))))
                .containsExactly("08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00");
        assertThat(horas(List.of(manana, new Turno(LocalTime.of(10, 30), LocalTime.of(12, 0)))))
                .containsExactly("08:00", "08:30", "09:00", "10:30", "11:00");
        assertThat(horas(List.of(manana))).containsExactly("08:00", "08:30", "09:00");
    }

    private static List<String> horas(List<Turno> turnos) {
        return CalculoFranjas.franjas(DIA, LocalTime.of(8, 0), LocalTime.of(12, 0), 60, turnos, List.of(),
                DIA.atStartOfDay()).stream().map(t -> t.toLocalTime().toString()).toList();
    }
}
