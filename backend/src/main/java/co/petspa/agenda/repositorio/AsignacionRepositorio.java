package co.petspa.agenda.repositorio;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AsignacionRepositorio extends JpaRepository<AsignacionTrabajador, Long> {

    @Query("select a from AsignacionTrabajador a join fetch a.groomer join fetch a.sede")
    List<AsignacionTrabajador> findTodas();

    List<AsignacionTrabajador> findByGroomerId(Long groomerId);

    /** Los tramos de esos días de los trabajadores activos (los de un inactivo se conservan). */
    @Query("select a from AsignacionTrabajador a where a.diaSemana in :dias and a.groomer.activo = true")
    List<AsignacionTrabajador> deActivos(@Param("dias") Collection<Short> dias);

    @Query("select a from AsignacionTrabajador a join fetch a.sede where a.groomer.id = :groomerId and a.diaSemana = :dia")
    List<AsignacionTrabajador> delDia(@Param("groomerId") Long groomerId, @Param("dia") short dia);

    @Query("select a from AsignacionTrabajador a where a.sede.id = :sedeId and a.diaSemana = :dia")
    List<AsignacionTrabajador> enSede(@Param("sedeId") Long sedeId, @Param("dia") short dia);

    /** Tramos de los trabajadores activos asignados a la sede ese día de la semana. */
    @Query("""
            select a from AsignacionTrabajador a
            where a.sede.id = :sedeId and a.diaSemana = :dia and a.groomer.activo = true""")
    List<AsignacionTrabajador> activas(@Param("sedeId") Long sedeId, @Param("dia") short dia);
}
