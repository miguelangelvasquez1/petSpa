package co.petspa.notificaciones.servicio;

import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.repositorio.NotificacionRepositorio;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Webhook de WhatsApp Cloud API: verificación de la suscripción y estados de entrega (sent, delivered, read,
 * failed). La firma {@code X-Hub-Signature-256} es un HMAC-SHA256 del cuerpo crudo con el App Secret.
 */
@Service
public class WebhookWhatsapp {

    private static final Logger log = LoggerFactory.getLogger(WebhookWhatsapp.class);

    private final NotificacionRepositorio notificaciones;
    private final CitaRepositorio citas;
    private final DespachadorAvisos despachador;
    private final JsonMapper json;
    private final String appSecret;
    private final String verifyToken;
    private final ZoneId zona;

    WebhookWhatsapp(NotificacionRepositorio notificaciones, CitaRepositorio citas, DespachadorAvisos despachador,
            JsonMapper json, @Value("${petspa.whatsapp.app-secret}") String appSecret,
            @Value("${petspa.whatsapp.verify-token}") String verifyToken,
            @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.notificaciones = notificaciones;
        this.citas = citas;
        this.despachador = despachador;
        this.json = json;
        this.appSecret = appSecret;
        this.verifyToken = verifyToken;
        this.zona = zona;
    }

    public boolean suscripcionValida(String modo, String token) {
        return "subscribe".equals(modo) && !verifyToken.isBlank() && iguales(verifyToken, token);
    }

    public boolean firmaValida(byte[] cuerpo, String firma) {
        if (appSecret.isBlank() || firma == null || !firma.startsWith("sha256=")) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(appSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String esperada = "sha256=" + HexFormat.of().formatHex(mac.doFinal(cuerpo));
            return iguales(esperada, firma);
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Un cuerpo firmado pero que no se entiende se ignora (se registra): Meta no debe reintentarlo por días. */
    @Transactional
    public void procesar(byte[] cuerpo) {
        JsonNode raiz;
        try {
            raiz = json.readTree(cuerpo);
        } catch (JacksonException e) {
            log.warn("Webhook de WhatsApp con JSON inválido");
            return;
        }
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        for (JsonNode entrada : raiz.path("entry")) {
            for (JsonNode cambio : entrada.path("changes")) {
                for (JsonNode estado : cambio.path("value").path("statuses")) {
                    aplicar(estado, ahora);
                }
            }
        }
    }

    private void aplicar(JsonNode estado, OffsetDateTime ahora) {
        EstadoNotificacion nuevo = switch (estado.path("status").asString("")) {
            case "sent" -> EstadoNotificacion.ENVIADA;
            case "delivered" -> EstadoNotificacion.ENTREGADA;
            case "read" -> EstadoNotificacion.LEIDA;
            case "failed" -> EstadoNotificacion.FALLIDA;
            default -> null;
        };
        if (nuevo == null) {
            return;
        }
        notificaciones.findByProveedorMsgId(estado.path("id").asString("")).ifPresent(n -> {
            EstadoNotificacion antes = n.getEstado();
            JsonNode error = estado.path("errors").path(0);
            n.estadoProveedor(nuevo, error.isMissingNode() ? "Meta no pudo entregar el mensaje."
                    : "Meta " + error.path("code").asString("") + ": " + error.path("title").asString(""));
            if (antes != EstadoNotificacion.FALLIDA && n.getEstado() == EstadoNotificacion.FALLIDA) {
                citas.findDetalleById(n.getCitaId()).ifPresent(c -> despachador.respaldoPorCorreo(n, c, ahora));
            }
        });
    }

    private static boolean iguales(String a, String b) {
        return b != null && MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}
