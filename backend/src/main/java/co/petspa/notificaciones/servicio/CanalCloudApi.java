package co.petspa.notificaciones.servicio;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/** WhatsApp Cloud API de Meta (REQ-27): mensajes de plantilla por {@code POST /{phone-number-id}/messages}. */
class CanalCloudApi implements CanalMensajeria {

    private final RestClient http;
    private final String phoneNumberId;
    private final boolean configurado;

    CanalCloudApi(String urlBase, String version, String token, String phoneNumberId) {
        JdkClientHttpRequestFactory conexion = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        conexion.setReadTimeout(Duration.ofSeconds(15));
        this.phoneNumberId = phoneNumberId;
        this.configurado = !token.isBlank() && !phoneNumberId.isBlank();
        this.http = RestClient.builder()
                .requestFactory(conexion)
                .baseUrl(urlBase + "/" + version)
                .defaultHeader("Authorization", "Bearer " + token)
                .build();
    }

    @Override
    public String nombre() {
        return "CLOUD_API";
    }

    @Override
    public boolean exigePlantillaVigente() {
        return true;
    }

    record Respuesta(List<Map<String, Object>> messages) {
    }

    @Override
    public String enviar(Mensaje m) {
        if (!configurado) {
            throw new EnvioFallido("WhatsApp Cloud API sin configurar (token o phone-number-id).", false);
        }
        Map<String, Object> plantilla = new LinkedHashMap<>();
        plantilla.put("name", m.plantilla());
        plantilla.put("language", Map.of("code", m.idioma()));
        if (!m.parametros().isEmpty()) {
            plantilla.put("components", List.of(Map.of("type", "body", "parameters",
                    m.parametros().stream().map(p -> Map.of("type", "text", "text", p)).toList())));
        }
        Map<String, Object> cuerpo = Map.of("messaging_product", "whatsapp",
                "to", m.telefono().replace("+", ""), "type", "template", "template", plantilla);
        try {
            Respuesta r = http.post().uri("/{id}/messages", phoneNumberId).contentType(MediaType.APPLICATION_JSON)
                    .body(cuerpo).retrieve().body(Respuesta.class);
            if (r == null || r.messages() == null || r.messages().isEmpty()) {
                throw new EnvioFallido("Meta no devolvió el id del mensaje.", true);
            }
            return String.valueOf(r.messages().getFirst().get("id"));
        } catch (RestClientResponseException e) {
            int codigo = e.getStatusCode().value();
            // 429 y 5xx son pasajeros; un 4xx (plantilla, número o token inválidos) no se arregla reintentando.
            throw new EnvioFallido("Meta respondió " + codigo + ": " + recortar(e.getResponseBodyAsString()),
                    codigo == 429 || codigo >= 500);
        } catch (ResourceAccessException e) {
            throw new EnvioFallido("Sin conexión con Meta: " + e.getClass().getSimpleName(), true);
        }
    }

    @Override
    public EstadoCanal estado() {
        if (!configurado) {
            return new EstadoCanal(nombre(), Conexion.NO_CONFIGURADO,
                    "Faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_NUMBER_ID en las variables de entorno.");
        }
        try {
            Map<?, ?> numero = http.get().uri("/{id}?fields=display_phone_number,verified_name", phoneNumberId)
                    .retrieve().body(Map.class);
            return new EstadoCanal(nombre(), Conexion.CONECTADO, "Número " + (numero == null ? "?"
                    : numero.get("display_phone_number") + " (" + numero.get("verified_name") + ")"));
        } catch (RestClientResponseException e) {
            return new EstadoCanal(nombre(), Conexion.ERROR, "Meta respondió " + e.getStatusCode().value()
                    + ". Revisa el token y el phone-number-id.");
        } catch (ResourceAccessException e) {
            return new EstadoCanal(nombre(), Conexion.ERROR, "Meta no responde. Intenta de nuevo en unos minutos.");
        }
    }

    private static String recortar(String texto) {
        return texto == null ? "" : texto.length() > 300 ? texto.substring(0, 300) : texto;
    }
}
