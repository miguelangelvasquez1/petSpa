package co.petspa.compartido.correo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import co.petspa.compartido.correo.EnvioCorreo.Contenido;
import jakarta.mail.Message;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.util.Properties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.javamail.JavaMailSender;

@DisplayName("Correos con la plantilla de la app")
class EnvioCorreoTest {

    private final JavaMailSender sender = mock(JavaMailSender.class);
    private final EnvioCorreo envio = new EnvioCorreo(sender, "no-responder@petspa.test", "Peluquería <Canina>", "soporte@petspa.test");

    private MimeMessage enviar(Contenido contenido) throws Exception {
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        envio.enviar("laura@example.com", "Asunto", contenido);
        ArgumentCaptor<MimeMessage> captura = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(captura.capture());
        MimeMessage mensaje = captura.getValue();
        mensaje.saveChanges();
        return mensaje;
    }

    private static String parte(Part parte, String tipo) throws Exception {
        if (parte.isMimeType(tipo)) {
            return (String) parte.getContent();
        }
        if (parte.isMimeType("multipart/*")) {
            Multipart partes = (Multipart) parte.getContent();
            for (int i = 0; i < partes.getCount(); i++) {
                String texto = parte(partes.getBodyPart(i), tipo);
                if (!texto.isEmpty()) {
                    return texto;
                }
            }
        }
        return "";
    }

    @Test
    @DisplayName("lleva HTML y texto plano, con el botón, el enlace y el nombre del negocio como remitente")
    void htmlYTexto() throws Exception {
        MimeMessage m = enviar(new Contenido("Cambia tu contraseña", "Hola:\n\nAbre el enlace.", "Cambiar mi contraseña",
                "https://app.test/restablecer?token=abc_123", "Si no fuiste tú, ignora este mensaje."));

        assertThat(m.getRecipients(Message.RecipientType.TO)[0].toString()).isEqualTo("laura@example.com");
        assertThat(m.getFrom()[0].toString()).contains("no-responder@petspa.test");

        String html = parte(m, "text/html");
        assertThat(html).contains("Cambiar mi contraseña", "href=\"https://app.test/restablecer?token=abc_123\"",
                "Si no fuiste tú", "#d3136e");

        String texto = parte(m, "text/plain");
        assertThat(texto).contains("Cambiar mi contraseña:\nhttps://app.test/restablecer?token=abc_123");

        // Correo de contacto al pie, en las dos versiones.
        assertThat(html).contains("href=\"mailto:soporte@petspa.test\"");
        assertThat(texto).contains("¿Dudas? Escríbenos a soporte@petspa.test");
    }

    @Test
    @DisplayName("escapa el HTML del contenido y del nombre del negocio")
    void escapaHtml() throws Exception {
        MimeMessage m = enviar(new Contenido("Aviso", "<script>alert(1)</script>", null, null, null));

        String html = parte(m, "text/html");
        assertThat(html).doesNotContain("<script>").contains("&lt;script&gt;").contains("Peluquería &lt;Canina&gt;");
        assertThat(html).doesNotContain("Si el botón no funciona");
    }
}
