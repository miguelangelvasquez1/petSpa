package co.petspa.citas.repositorio;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CitaRepositorio extends JpaRepository<Cita, Long> {

    /** Citas de la sede que se cruzan con [desde, hasta) y siguen ocupando cupo. */
    @Query("""
            select c from Cita c
            where c.sede.id = :sedeId and c.inicio < :hasta and c.fin > :desde and c.estado not in :liberan""")
    List<Cita> ocupando(@Param("sedeId") Long sedeId, @Param("desde") OffsetDateTime desde,
            @Param("hasta") OffsetDateTime hasta, @Param("liberan") Collection<EstadoCita> liberan);

    boolean existsByCodigo(String codigo);

    @EntityGraph(attributePaths = {"mascota", "sede", "servicios", "servicios.servicio"})
    Optional<Cita> findDetalleById(Long id);

    @EntityGraph(attributePaths = {"mascota", "sede", "servicios", "servicios.servicio"})
    List<Cita> findByMascotaClienteIdOrderByInicioDesc(Long clienteId);

    @EntityGraph(attributePaths = {"mascota", "sede", "servicios", "servicios.servicio"})
    @Query("""
            select c from Cita c where c.inicio >= :desde and c.inicio < :hasta
              and (:sedeId is null or c.sede.id = :sedeId) order by c.inicio""")
    List<Cita> entre(@Param("desde") OffsetDateTime desde, @Param("hasta") OffsetDateTime hasta,
            @Param("sedeId") Long sedeId);
}
