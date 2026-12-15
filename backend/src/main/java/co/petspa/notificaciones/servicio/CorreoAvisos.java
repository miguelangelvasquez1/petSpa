package co.petspa.notificaciones.servicio;

import co.petspa.compartido.correo.EnvioCorreo;
import co.petspa.compartido.correo.EnvioCorreo.Contenido;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Canal secundario (REQ-8): el mismo texto del aviso por correo. */
@Component
class CorreoAvisos {

    private final EnvioCorreo correo;
    private final String negocio;

    CorreoAvisos(EnvioCorreo correo, @Value("${petspa.negocio.nombre}") String negocio) {
        this.negocio = negocio;
        this.correo = correo;
    }

    void enviar(String para, String asunto, String texto) {
        String asuntoFinal = asunto.replace("{negocio}", negocio);
        correo.enviar(para, asuntoFinal, new Contenido(asuntoFinal, texto, null, null,
                "Para responder, escríbenos por WhatsApp."));
    }
}
