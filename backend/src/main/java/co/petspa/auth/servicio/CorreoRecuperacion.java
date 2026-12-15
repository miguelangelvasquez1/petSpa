package co.petspa.auth.servicio;

import co.petspa.auth.servicio.RecuperacionServicio.EnlaceSolicitado;
import co.petspa.compartido.correo.EnvioCorreo;
import co.petspa.compartido.correo.EnvioCorreo.Contenido;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Envía el enlace en segundo plano y después del commit: así el tiempo de respuesta no revela si el correo
 * existe y un fallo del SMTP no afecta la petición.
 */
@Component
class CorreoRecuperacion {

    private static final Logger log = LoggerFactory.getLogger(CorreoRecuperacion.class);

    private final EnvioCorreo correo;
    private final String urlFrontend;
    private final String negocio;

    CorreoRecuperacion(EnvioCorreo correo, @Value("${petspa.frontend-url}") String urlFrontend,
            @Value("${petspa.negocio.nombre}") String negocio) {
        this.negocio = negocio;
        this.correo = correo;
        this.urlFrontend = urlFrontend;
    }

    @Async
    @TransactionalEventListener
    void enviar(EnlaceSolicitado evento) {
        Contenido contenido = new Contenido(
                "Cambia tu contraseña",
                "Hola:\n\nRecibimos una solicitud para cambiar la contraseña de tu cuenta en %s. El enlace vence en %d minutos y sirve una sola vez."
                        .formatted(negocio, RecuperacionServicio.VIGENCIA.toMinutes()),
                "Cambiar mi contraseña",
                "%s/restablecer?token=%s".formatted(urlFrontend, evento.token()),
                "Si no fuiste tú, ignora este mensaje: tu contraseña sigue igual.");
        try {
            correo.enviar(evento.email(), "Cambia tu contraseña de " + negocio, contenido);
        } catch (MailException e) {
            // Sin el mensaje de la excepción, que puede incluir el correo del destinatario (Ley 1581).
            log.error("No se pudo enviar el correo de recuperación: {}", e.getClass().getSimpleName());
        }
    }
}
