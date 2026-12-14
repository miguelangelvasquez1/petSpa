package co.petspa.notificaciones.servicio;

import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Desarrollo y pruebas: no envía nada, solo deja constancia en el log (sin el número, Ley 1581). */
class CanalLog implements CanalMensajeria {

    private static final Logger log = LoggerFactory.getLogger(CanalLog.class);

    @Override
    public String nombre() {
        return "LOG";
    }

    @Override
    public boolean exigePlantillaVigente() {
        return false;
    }

    @Override
    public String enviar(Mensaje mensaje) {
        log.info("WhatsApp simulado ({}): {}", mensaje.plantilla(), mensaje.texto());
        return "log-" + UUID.randomUUID();
    }

    @Override
    public EstadoCanal estado() {
        return new EstadoCanal(nombre(), Conexion.CONECTADO, "Modo de prueba: los mensajes solo quedan en el log.");
    }
}
