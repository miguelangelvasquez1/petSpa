package co.petspa.reportes.repositorio;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/** Consultas agregadas del reporte de citas (HU-11). Usan el índice ix_cita_inicio (V4). */
public interface ReporteRepositorio extends Repository<Cita, Long> {

    record PorEstado(EstadoCita estado, long citas, BigDecimal valor) {
    }

    record PorSede(Long sedeId, String sede, EstadoCita estado, long citas, BigDecimal valor) {
    }

    record PorTrabajador(Long groomerId, String groomer, EstadoCita estado, long citas, BigDecimal valor) {
    }

    @Query("""
            select new co.petspa.reportes.repositorio.ReporteRepositorio$PorEstado(c.estado, count(c), sum(c.valorTotal))
            from Cita c where c.inicio >= :desde and c.inicio < :hasta and (:sedeId is null or c.sede.id = :sedeId)
            group by c.estado""")
    List<PorEstado> porEstado(@Param("desde") OffsetDateTime desde, @Param("hasta") OffsetDateTime hasta,
            @Param("sedeId") Long sedeId);

    @Query("""
            select new co.petspa.reportes.repositorio.ReporteRepositorio$PorSede(s.id, s.nombre, c.estado, count(c),
              sum(c.valorTotal))
            from Cita c join c.sede s
            where c.inicio >= :desde and c.inicio < :hasta and (:sedeId is null or s.id = :sedeId)
            group by s.id, s.nombre, c.estado""")
    List<PorSede> porSede(@Param("desde") OffsetDateTime desde, @Param("hasta") OffsetDateTime hasta,
            @Param("sedeId") Long sedeId);

    /** Solo citas con trabajador: se asigna al iniciar la atención. */
    @Query("""
            select new co.petspa.reportes.repositorio.ReporteRepositorio$PorTrabajador(g.id, g.nombre, c.estado,
              count(c), sum(c.valorTotal))
            from Cita c join c.groomer g
            where c.inicio >= :desde and c.inicio < :hasta and (:sedeId is null or c.sede.id = :sedeId)
            group by g.id, g.nombre, c.estado""")
    List<PorTrabajador> porTrabajador(@Param("desde") OffsetDateTime desde, @Param("hasta") OffsetDateTime hasta,
            @Param("sedeId") Long sedeId);
}
