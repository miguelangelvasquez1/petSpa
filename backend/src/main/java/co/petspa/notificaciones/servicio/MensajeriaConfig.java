package co.petspa.notificaciones.servicio;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class MensajeriaConfig {

    private static final Logger log = LoggerFactory.getLogger(MensajeriaConfig.class);

    /** Las credenciales viven en variables de entorno (Render), nunca en la base de datos ni en el código. */
    @Bean
    CanalMensajeria canalMensajeria(@Value("${petspa.whatsapp.canal}") String canal,
            @Value("${petspa.whatsapp.api-url}") String urlBase,
            @Value("${petspa.whatsapp.api-version}") String version,
            @Value("${petspa.whatsapp.token}") String token,
            @Value("${petspa.whatsapp.phone-number-id}") String phoneNumberId) {
        CanalMensajeria elegido = switch (canal.strip().toUpperCase()) {
            case "CLOUD_API" -> new CanalCloudApi(urlBase, version, token, phoneNumberId);
            case "MANUAL" -> new CanalManual();
            case "LOG" -> new CanalLog();
            default -> throw new IllegalStateException("petspa.whatsapp.canal debe ser CLOUD_API, MANUAL o LOG");
        };
        log.info("Canal de WhatsApp: {}", elegido.nombre());
        return elegido;
    }
}
