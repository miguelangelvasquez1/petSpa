package co.petspa.citas;

import static org.assertj.core.api.Assertions.assertThat;

import co.petspa.citas.dominio.EstadoCita;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Máquina de estados de la cita")
class EstadoCitaTest {

    @Test
    @DisplayName("Solo se permiten las transiciones del diagrama")
    void transiciones() {
        assertThat(EstadoCita.CONFIRMADA.puedePasarA(EstadoCita.RECIBIDA)).isTrue();
        assertThat(EstadoCita.CONFIRMADA.puedePasarA(EstadoCita.CANCELADA)).isTrue();
        assertThat(EstadoCita.CONFIRMADA.puedePasarA(EstadoCita.NO_ASISTIO)).isTrue();
        assertThat(EstadoCita.RECIBIDA.puedePasarA(EstadoCita.EN_ATENCION)).isTrue();
        assertThat(EstadoCita.EN_ATENCION.puedePasarA(EstadoCita.LISTA_PARA_RECOGER)).isTrue();
        assertThat(EstadoCita.LISTA_PARA_RECOGER.puedePasarA(EstadoCita.ENTREGADA)).isTrue();

        assertThat(EstadoCita.CONFIRMADA.puedePasarA(EstadoCita.EN_ATENCION)).isFalse();
        assertThat(EstadoCita.RECIBIDA.puedePasarA(EstadoCita.CANCELADA)).isFalse();
        assertThat(EstadoCita.ENTREGADA.puedePasarA(EstadoCita.CONFIRMADA)).isFalse();
        assertThat(EstadoCita.CANCELADA.puedePasarA(EstadoCita.CONFIRMADA)).isFalse();
    }
}
