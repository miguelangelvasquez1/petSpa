package co.petspa.notificaciones.servicio;

/**
 * Sin API de WhatsApp: el aviso queda FALLIDA con el texto listo y el personal lo envía desde la agenda con el
 * enlace wa.me ({@code GET /notificaciones/{id}/enlace-manual}).
 */
class CanalManual implements CanalMensajeria {

    @Override
    public String nombre() {
        return "MANUAL";
    }

    @Override
    public boolean exigePlantillaVigente() {
        return false;
    }

    @Override
    public String enviar(Mensaje mensaje) {
        throw new EnvioFallido("Envío manual: ábrelo desde la agenda con el enlace de WhatsApp.", false);
    }

    @Override
    public EstadoCanal estado() {
        return new EstadoCanal(nombre(), Conexion.CONECTADO,
                "Envío manual: el personal envía cada aviso con un enlace de WhatsApp desde la agenda.");
    }
}
