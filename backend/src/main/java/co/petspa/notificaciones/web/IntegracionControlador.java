package co.petspa.notificaciones.web;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.notificaciones.servicio.DespachadorAvisos;
import co.petspa.notificaciones.servicio.WebhookWhatsapp;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Integraciones sin JWT: el cron externo (X-Cron-Token) y el webhook de Meta (firma X-Hub-Signature-256). */
@RestController
class IntegracionControlador {

    /** Meta envía como mucho 3 MB. Se corta al leer, antes de comprobar la firma: la ruta es pública y la memoria, poca. */
    private static final int MAXIMO_WEBHOOK = 3 * 1024 * 1024;

    private final DespachadorAvisos despachador;
    private final WebhookWhatsapp webhook;
    private final String tokenCron;

    IntegracionControlador(DespachadorAvisos despachador, WebhookWhatsapp webhook,
            @Value("${petspa.cron.token}") String tokenCron) {
        this.despachador = despachador;
        this.webhook = webhook;
        this.tokenCron = tokenCron;
    }

    /** cron-job.org cada 5 min. Sin CRON_TOKEN configurado, el endpoint queda cerrado. */
    @PostMapping("/api/v1/internal/tareas/ejecutar")
    DespachadorAvisos.Resumen ejecutar(@RequestHeader(name = "X-Cron-Token", required = false) String token) {
        if (tokenCron.isBlank() || token == null || !MessageDigest.isEqual(tokenCron.getBytes(StandardCharsets.UTF_8),
                token.getBytes(StandardCharsets.UTF_8))) {
            throw new ErrorNegocio(CodigoError.NO_AUTENTICADO, "Token del cron inválido.");
        }
        return despachador.ejecutar();
    }

    @GetMapping(value = "/api/v1/webhooks/whatsapp", produces = MediaType.TEXT_PLAIN_VALUE)
    ResponseEntity<String> verificar(@RequestParam(name = "hub.mode", required = false) String modo,
            @RequestParam(name = "hub.verify_token", required = false) String token,
            @RequestParam(name = "hub.challenge", required = false) String reto) {
        return webhook.suscripcionValida(modo, token) && reto != null ? ResponseEntity.ok(reto)
                : ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }

    @PostMapping("/api/v1/webhooks/whatsapp")
    ResponseEntity<Void> recibir(InputStream entrada,
            @RequestHeader(name = "X-Hub-Signature-256", required = false) String firma) throws IOException {
        if (firma == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        byte[] cuerpo = entrada.readNBytes(MAXIMO_WEBHOOK + 1);
        if (cuerpo.length > MAXIMO_WEBHOOK) {
            return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).build();
        }
        if (!webhook.firmaValida(cuerpo, firma)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        webhook.procesar(cuerpo);
        return ResponseEntity.ok().build();
    }
}
