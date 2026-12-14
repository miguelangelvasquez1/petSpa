package co.petspa.notificaciones.repositorio;

import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificacionRepositorio extends JpaRepository<Notificacion, Long> {

    /** La siguiente por enviar, bloqueada para esta transacción; otra ejecución del cron la salta. */
    @Query(value = """
            select * from notificacion where estado = 'PROGRAMADA' and programada_para <= :ahora
            order by programada_para, id limit 1 for update skip locked""", nativeQuery = true)
    Optional<Notificacion> siguientePorEnviar(@Param("ahora") OffsetDateTime ahora);

    @EntityGraph(attributePaths = "plantilla")
    Optional<Notificacion> findConPlantillaById(Long id);

    List<Notificacion> findByCitaIdOrderByIdDesc(Long citaId);

    List<Notificacion> findByCitaIdAndEstado(Long citaId, EstadoNotificacion estado);

    List<Notificacion> findByTipoAndEstado(TipoPlantilla tipo, EstadoNotificacion estado);

    boolean existsByCitaIdAndTipoAndEstadoIn(Long citaId, TipoPlantilla tipo, Collection<EstadoNotificacion> estados);

    List<Notificacion> findByCitaIdInAndEstado(Collection<Long> citaIds, EstadoNotificacion estado);

    /** HU-14: citas que ya recibieron un aviso de este tipo a partir de la cita de origen (no cancelado). */
    @Query("""
            select distinct n.citaId from Notificacion n
            where n.citaOrigenId = :origenId and n.tipo = :tipo and n.estado <> co.petspa.notificaciones.dominio.EstadoNotificacion.CANCELADA""")
    List<Long> yaAvisadas(@Param("origenId") Long origenId, @Param("tipo") TipoPlantilla tipo);

    Optional<Notificacion> findByProveedorMsgId(String proveedorMsgId);
}
