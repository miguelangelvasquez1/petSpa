package co.petspa.compartido.archivos;

import java.nio.file.Path;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class AlmacenamientoConfig {

    private static final Logger log = LoggerFactory.getLogger(AlmacenamientoConfig.class);

    @Bean
    AlmacenamientoArchivos almacenamientoArchivos(
            @Value("${petspa.almacenamiento.supabase-url}") String url,
            @Value("${petspa.almacenamiento.supabase-service-key}") String clave,
            @Value("${petspa.almacenamiento.bucket}") String bucket,
            @Value("${petspa.almacenamiento.ruta-local}") String rutaLocal) {
        if (url.isBlank() || clave.isBlank()) {
            log.warn("Supabase Storage sin configurar: las imágenes se guardan en el disco local ({})", rutaLocal);
            return new AlmacenamientoLocal(Path.of(rutaLocal));
        }
        return new AlmacenamientoSupabase(url, clave, bucket);
    }
}
