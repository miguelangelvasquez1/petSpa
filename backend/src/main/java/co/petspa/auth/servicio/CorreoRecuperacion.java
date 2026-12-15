package co.petspa.auth.servicio;

import co.petspa.auth.servicio.RecuperacionServicio.EnlaceSolicitado;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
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

    private final JavaMailSender correo;
    private final String remitente;
    private final String urlFrontend;
    private final String negocio;

    CorreoRecuperacion(JavaMailSender correo, @Value("${petspa.correo.remitente}") String remitente,
            @Value("${petspa.frontend-url}") String urlFrontend, @Value("${petspa.negocio.nombre}") String negocio) {
        this.negocio = negocio;
        this.correo = correo;
        this.remitente = remitente;
        this.urlFrontend = urlFrontend;
    }

    @Async
    @TransactionalEventListener
    void enviar(EnlaceSolicitado evento) {
        SimpleMailMessage mensaje = new SimpleMailMessage();
        mensaje.setFrom(remitente);
        mensaje.setTo(evento.email());
        mensaje.setSubject("Cambia tu contraseña de " + negocio);
        mensaje.setText("""
                Hola:

                Recibimos una solicitud para cambiar la contraseña de tu cuenta en %s.
                Abre este enlace para elegir una nueva (vence en %d minutos y sirve una sola vez):

                %s/restablecer?token=%s

                Si no fuiste tú, ignora este mensaje: tu contraseña sigue igual.
                """.formatted(negocio, RecuperacionServicio.VIGENCIA.toMinutes(), urlFrontend, evento.token()));
        try {
            correo.send(mensaje);
        } catch (MailException e) {
            // Sin el mensaje de la excepción, que puede incluir el correo del destinatario (Ley 1581).
            log.error("No se pudo enviar el correo de recuperación: {}", e.getClass().getSimpleName());
        }
    }
}
