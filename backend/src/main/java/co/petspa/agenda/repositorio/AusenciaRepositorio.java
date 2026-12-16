package co.petspa.agenda.repositorio;

import co.petspa.agenda.dominio.Ausencia;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AusenciaRepositorio extends JpaRepository<Ausencia, Long> {

    /** Ausencias que tocan algún día de [desde, hasta]. */
    @Query("""
            select a from Ausencia a join fetch a.groomer g
            where a.fechaDesde <= :hasta and a.fechaHasta >= :desde order by a.fechaDesde, a.horaInicio, g.nombre""")
    List<Ausencia> buscar(@Param("desde") LocalDate desde, @Param("hasta") LocalDate hasta);
}
