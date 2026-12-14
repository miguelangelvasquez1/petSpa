package co.petspa.citas.dominio;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;

/** 409 TRANSICION_INVALIDA: el estado actual de la cita no permite el cambio pedido. */
public class TransicionInvalida extends ErrorNegocio {

    public TransicionInvalida(EstadoCita desde, EstadoCita hacia) {
        super(CodigoError.TRANSICION_INVALIDA, "Una cita " + texto(desde) + " no puede pasar a " + texto(hacia) + ".");
    }

    public TransicionInvalida(String detalle) {
        super(CodigoError.TRANSICION_INVALIDA, detalle);
    }

    static String texto(EstadoCita estado) {
        return switch (estado) {
            case CONFIRMADA -> "confirmada";
            case RECIBIDA -> "recibida";
            case EN_ATENCION -> "en atención";
            case LISTA_PARA_RECOGER -> "lista para recoger";
            case ENTREGADA -> "entregada";
            case CANCELADA -> "cancelada";
            case NO_ASISTIO -> "marcada como no asistió";
        };
    }
}
