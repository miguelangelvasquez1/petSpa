package co.petspa.compartido.archivos;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;

/** Al arrancar comprueba, sin retrasar el inicio, que el bucket de las fotos exista y siga siendo privado (Ley 1581). */
@Component
class VerificacionBucket {

    private static final Logger log = LoggerFactory.getLogger(VerificacionBucket.class);

    private final AlmacenamientoArchivos archivos;

    VerificacionBucket(AlmacenamientoArchivos archivos) {
        this.archivos = archivos;
    }

    @Async
    @EventListener(ApplicationReadyEvent.class)
    void verificar() {
        if (!(archivos instanceof AlmacenamientoSupabase supabase)) {
            return;
        }
        try {
            if (supabase.esPublico()) {
                log.error("SEGURIDAD: el bucket de las fotos es PÚBLICO. Desactiva «Public bucket» en Supabase > Storage");
            } else {
                log.info("Bucket de las fotos: privado");
            }
        } catch (RestClientException e) {
            log.warn("No se pudo comprobar el bucket de las fotos (¿existe?, ¿es válida la clave?): {}",
                    e.getClass().getSimpleName());
        }
    }
}
