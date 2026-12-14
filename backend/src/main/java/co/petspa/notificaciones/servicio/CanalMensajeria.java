package co.petspa.notificaciones.servicio;

import java.util.List;

/**
 * Envío de WhatsApp intercambiable (ADR del spike de WhatsApp): CLOUD_API (Meta), MANUAL (enlace wa.me que envía
 * el personal) o LOG (desarrollo y pruebas). Se elige con {@code petspa.whatsapp.canal}.
 */
public interface CanalMensajeria {

    /** Plantilla con sus parámetros en orden ({{1}}, {{2}}…) y el texto ya armado, para los canales sin plantilla. */
    record Mensaje(String telefono, String plantilla, String idioma, List<String> parametros, String texto) {
    }

    enum Conexion {
        CONECTADO, NO_CONFIGURADO, ERROR
    }

    record EstadoCanal(String canal, Conexion conexion, String detalle) {
    }

    /** El envío no se pudo hacer. {@code reintentable}: vale la pena volver a intentar más tarde. */
    class EnvioFallido extends RuntimeException {

        private final boolean reintentable;

        public EnvioFallido(String mensaje, boolean reintentable) {
            super(mensaje);
            this.reintentable = reintentable;
        }

        public boolean reintentable() {
            return reintentable;
        }
    }

    String nombre();

    /** Solo las plantillas VIGENTE en Meta se pueden enviar por la API. */
    boolean exigePlantillaVigente();

    /** Envía y devuelve el id del mensaje en el proveedor (puede ser null). */
    String enviar(Mensaje mensaje);

    EstadoCanal estado();
}
