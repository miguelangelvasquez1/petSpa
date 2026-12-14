package co.petspa.citas.servicio;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Avisos de WhatsApp que no se pudieron entregar, para alertar en la agenda del día (HU-12 escenario 5).
 * Lo implementa el módulo notificaciones; así citas no depende de él.
 */
public interface AvisosDeCita {

    record AvisoFallido(Long id, String tipo, String error) {
    }

    Map<Long, List<AvisoFallido>> fallidos(Collection<Long> citaIds);
}
