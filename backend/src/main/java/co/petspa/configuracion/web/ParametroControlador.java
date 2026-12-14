package co.petspa.configuracion.web;

import co.petspa.configuracion.dominio.ClaveParametro;
import co.petspa.configuracion.dominio.Parametro;
import co.petspa.configuracion.dominio.TipoParametro;
import co.petspa.configuracion.servicio.Parametros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ParametroControlador {

    private final Parametros parametros;

    ParametroControlador(Parametros parametros) {
        this.parametros = parametros;
    }

    record ParametroRespuesta(String clave, String valor, TipoParametro tipo, boolean editable, boolean pendiente,
            String descripcion) {

        static ParametroRespuesta de(Parametro p) {
            return new ParametroRespuesta(p.getClave(), p.getValor(), p.getTipo(), p.isEditable(),
                    p.getValor() == null, p.getDescripcion());
        }
    }

    /** {@code valores}: clave → valor (texto). Vacío o null deja el parámetro pendiente. */
    record ParametrosPeticion(@NotEmpty(message = "Indica al menos un parámetro")
            @Size(max = 30, message = "Demasiados parámetros") Map<String, String> valores) {
    }

    /** Condiciones de puntualidad que se le muestran al cliente al agendar (REQ-25). Null = pendiente. */
    record CondicionesRespuesta(Integer toleranciaLlegadaMin, Integer plazoRecogidaMin, Integer anticipacionCancelarH) {
    }

    @GetMapping("/api/v1/parametros")
    List<ParametroRespuesta> listar() {
        return parametros.listar().stream().map(ParametroRespuesta::de).toList();
    }

    @PutMapping("/api/v1/parametros")
    List<ParametroRespuesta> actualizar(@Valid @RequestBody ParametrosPeticion p) {
        return parametros.actualizar(p.valores()).stream().map(ParametroRespuesta::de).toList();
    }

    @GetMapping("/api/v1/condiciones")
    CondicionesRespuesta condiciones() {
        return new CondicionesRespuesta(parametros.entero(ClaveParametro.TOLERANCIA_LLEGADA_MIN).orElse(null),
                parametros.entero(ClaveParametro.PLAZO_RECOGIDA_MIN).orElse(null),
                parametros.entero(ClaveParametro.ANTICIPACION_CANCELAR_H).orElse(null));
    }
}
