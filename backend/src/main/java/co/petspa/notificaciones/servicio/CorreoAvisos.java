package co.petspa.notificaciones.servicio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/** Canal secundario (REQ-8): el mismo texto del aviso por correo. */
@Component
class CorreoAvisos {

    private final JavaMailSender correo;
    private final String remitente;
    private final String negocio;

    CorreoAvisos(JavaMailSender correo, @Value("${petspa.correo.remitente}") String remitente,
            @Value("${petspa.negocio.nombre}") String negocio) {
        this.negocio = negocio;
        this.correo = correo;
        this.remitente = remitente;
    }

    void enviar(String para, String asunto, String texto) {
        SimpleMailMessage mensaje = new SimpleMailMessage();
        mensaje.setFrom(remitente);
        mensaje.setTo(para);
        mensaje.setSubject(asunto.replace("{negocio}", negocio));
        mensaje.setText(texto + "\n\n" + negocio + ". Este correo es automático: para responder, escríbenos por WhatsApp.");
        correo.send(mensaje);
    }
}
