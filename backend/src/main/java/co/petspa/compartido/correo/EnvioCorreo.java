package co.petspa.compartido.correo;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.io.UnsupportedEncodingException;
import java.util.Arrays;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/**
 * Envía los correos de la app con la misma presentación: HTML con la paleta del negocio y, aparte, la versión en
 * texto plano para los clientes de correo que no muestran HTML. Un fallo del SMTP sale como {@code MailException}.
 *
 * <p>Los colores de la plantilla repiten los tokens de {@code frontend/src/index.css}: los correos no soportan variables
 * CSS ni fuentes propias, así que van en línea y con fuentes de respaldo.
 */
@Component
public class EnvioCorreo {

    /** Texto del correo. {@code boton*} y {@code nota} son opcionales (pueden ser null). */
    public record Contenido(String titulo, String texto, String botonTexto, String botonUrl, String nota) {
    }

    // primario-600, primario-50, fondo, superficie, borde, tinta, tinta-suave (index.css)
    private static final String COLOR_MARCA = "#d3136e";
    private static final String COLOR_SUAVE = "#fff3f6";
    private static final String COLOR_FONDO = "#f8f7fb";
    private static final String COLOR_BORDE = "#e4e1ec";
    private static final String COLOR_TINTA = "#1e1a2b";
    private static final String COLOR_TINTA_SUAVE = "#5c5670";
    private static final String FUENTE_TITULO = "'Nunito','Trebuchet MS',Arial,sans-serif";
    private static final String FUENTE_TEXTO = "'Inter',Arial,Helvetica,sans-serif";

    private final JavaMailSender correo;
    private final String remitente;
    private final String negocio;
    private final String contacto;

    EnvioCorreo(JavaMailSender correo, @Value("${petspa.correo.remitente}") String remitente,
            @Value("${petspa.negocio.nombre}") String negocio, @Value("${petspa.negocio.correo-contacto}") String contacto) {
        this.correo = correo;
        this.remitente = remitente;
        this.negocio = negocio;
        this.contacto = contacto;
    }

    public void enviar(String para, String asunto, Contenido contenido) {
        MimeMessage mensaje = correo.createMimeMessage();
        try {
            MimeMessageHelper ayuda = new MimeMessageHelper(mensaje, true, "UTF-8");
            ayuda.setFrom(new InternetAddress(remitente, negocio, "UTF-8"));
            ayuda.setTo(para);
            ayuda.setSubject(asunto);
            ayuda.setText(textoPlano(contenido), html(contenido));
        } catch (MessagingException | UnsupportedEncodingException e) {
            throw new MailPreparationException("No se pudo armar el correo", e);
        }
        correo.send(mensaje);
    }

    private String textoPlano(Contenido c) {
        StringBuilder t = new StringBuilder(c.titulo()).append("\n\n").append(c.texto()).append("\n\n");
        if (c.botonUrl() != null) {
            t.append(c.botonTexto()).append(":\n").append(c.botonUrl()).append("\n\n");
        }
        if (c.nota() != null) {
            t.append(c.nota()).append("\n\n");
        }
        t.append("—\n").append(negocio).append("\n");
        if (!contacto.isBlank()) {
            t.append("¿Dudas? Escríbenos a ").append(contacto).append("\n");
        }
        return t.toString();
    }

    private String html(Contenido c) {
        String parrafos = Arrays.stream(c.texto().split("\n\n"))
                .map(p -> "<p style=\"margin:0 0 16px;\">" + escapar(p).replace("\n", "<br>") + "</p>")
                .collect(Collectors.joining());
        String boton = c.botonUrl() == null ? "" : """
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr>
                  <td bgcolor="%s" style="border-radius:12px;">
                    <a href="%s" style="display:inline-block;padding:14px 28px;font-family:%s;font-size:16px;\
                font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">%s</a>
                  </td></tr></table>
                <p style="margin:0 0 16px;font-size:13px;color:%s;">Si el botón no funciona, copia y pega este enlace en tu navegador:<br>
                  <a href="%s" style="color:%s;word-break:break-all;">%s</a></p>
                """.formatted(COLOR_MARCA, escapar(c.botonUrl()), FUENTE_TEXTO, escapar(c.botonTexto()),
                COLOR_TINTA_SUAVE, escapar(c.botonUrl()), COLOR_MARCA, escapar(c.botonUrl()));
        String nota = c.nota() == null ? "" : """
                <div style="margin-top:8px;padding:14px 16px;background:%s;border-radius:12px;font-size:14px;color:%s;">%s</div>
                """.formatted(COLOR_SUAVE, COLOR_TINTA_SUAVE, escapar(c.nota()));
        return """
                <!DOCTYPE html>
                <html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
                <body style="margin:0;padding:0;background:%1$s;">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="background:%1$s;padding:24px 12px;"><tr><td align="center">
                  <table role="presentation" width="100%%" cellpadding="0" cellspacing="0"
                         style="max-width:560px;background:#ffffff;border:1px solid %2$s;border-radius:16px;overflow:hidden;">
                    <tr><td bgcolor="%3$s" style="background:%3$s;padding:20px 28px;font-family:%4$s;font-size:20px;\
                font-weight:800;color:#ffffff;">%5$s</td></tr>
                    <tr><td style="padding:28px;font-family:%6$s;font-size:16px;line-height:1.6;color:%7$s;">
                      <h1 style="margin:0 0 16px;font-family:%4$s;font-size:22px;line-height:1.3;color:%7$s;">%8$s</h1>
                      %9$s%10$s%11$s
                    </td></tr>
                    <tr><td style="padding:16px 28px;border-top:1px solid %2$s;font-family:%6$s;font-size:12px;color:%12$s;">
                      Este correo es automático, no respondas a esta dirección.%13$s<br>%5$s
                    </td></tr>
                  </table>
                </td></tr></table>
                </body></html>
                """.formatted(COLOR_FONDO, COLOR_BORDE, COLOR_MARCA, FUENTE_TITULO, escapar(negocio), FUENTE_TEXTO,
                COLOR_TINTA, escapar(c.titulo()), parrafos, boton, nota, COLOR_TINTA_SUAVE, contactoHtml());
    }

    private String contactoHtml() {
        if (contacto.isBlank()) {
            return "";
        }
        String correoContacto = escapar(contacto);
        return "<br>¿Dudas? Escríbenos a <a href=\"mailto:%s\" style=\"color:%s;\">%s</a>".formatted(correoContacto, COLOR_MARCA, correoContacto);
    }

    private static String escapar(String texto) {
        return HtmlUtils.htmlEscape(texto, "UTF-8"); // deja las tildes y la ñ tal cual; escapa solo < > & " '
    }
}
