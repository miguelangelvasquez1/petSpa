package co.petspa.notificaciones.servicio;

import co.petspa.citas.servicio.AvisosDeCita;
import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.repositorio.NotificacionRepositorio;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class ConsultaAvisos implements AvisosDeCita {

    private final NotificacionRepositorio notificaciones;

    ConsultaAvisos(NotificacionRepositorio notificaciones) {
        this.notificaciones = notificaciones;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, List<AvisoFallido>> fallidos(Collection<Long> citaIds) {
        if (citaIds.isEmpty()) {
            return Map.of();
        }
        return notificaciones.findByCitaIdInAndEstado(citaIds, EstadoNotificacion.FALLIDA).stream()
                .collect(Collectors.groupingBy(n -> n.getCitaId(), Collectors.mapping(
                        n -> new AvisoFallido(n.getId(), n.getTipo().name(), n.getError()), Collectors.toList())));
    }
}
