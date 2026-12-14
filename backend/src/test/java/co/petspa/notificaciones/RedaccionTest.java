package co.petspa.notificaciones;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.servicio.Redaccion;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("HU-15: variables de las plantillas y estados de Meta")
class RedaccionTest {

    @Test
    @DisplayName("Las variables van desde {{1}}, sin saltos y dentro de las permitidas por el tipo")
    void variables() {
        assertThat(Redaccion.validar(TipoPlantilla.SEGUNDO_AVISO, "{{1}} te espera en {{2}}")).containsExactly(1, 2);
        assertThat(Redaccion.validar(TipoPlantilla.SEGUNDO_AVISO, "Sin variables")).isEmpty();
        assertThatThrownBy(() -> Redaccion.validar(TipoPlantilla.SEGUNDO_AVISO, "{{1}} y {{3}}"))
                .isInstanceOf(ErrorNegocio.class);
        assertThatThrownBy(() -> Redaccion.validar(TipoPlantilla.SEGUNDO_AVISO, "{{2}}"))
                .isInstanceOf(ErrorNegocio.class);
        assertThat(Redaccion.validar(TipoPlantilla.CONFIRMACION, "{{1}}{{2}}{{3}}{{4}}{{5}}{{6}}{{7}}{{8}}")).hasSize(8);
    }

    @Test
    @DisplayName("Los estados que informa Meta solo avanzan")
    void estadosDeMeta() {
        assertThat(EstadoNotificacion.ENVIADA.avanzaA(EstadoNotificacion.LEIDA)).isTrue();
        assertThat(EstadoNotificacion.LEIDA.avanzaA(EstadoNotificacion.ENTREGADA)).isFalse();
        assertThat(EstadoNotificacion.ENTREGADA.avanzaA(EstadoNotificacion.FALLIDA)).isTrue();
        assertThat(EstadoNotificacion.CANCELADA.avanzaA(EstadoNotificacion.ENTREGADA)).isFalse();
        assertThat(EstadoNotificacion.PROGRAMADA.avanzaA(EstadoNotificacion.ENVIADA)).isFalse();
    }
}
