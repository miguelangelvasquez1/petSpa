package co.petspa.agenda.repositorio;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AsignacionRepositorio extends JpaRepository<AsignacionTrabajador, Long> {

    @Query("select a from AsignacionTrabajador a join fetch a.groomer join fetch a.sede")
    List<AsignacionTrabajador> findTodas();

    List<AsignacionTrabajador> findByGroomerId(Long groomerId);

    @Query("select a from AsignacionTrabajador a join fetch a.sede where a.groomer.id = :groomerId and a.diaSemana = :dia")
    Optional<AsignacionTrabajador> delDia(@Param("groomerId") Long groomerId, @Param("dia") short dia);

    @Query("select count(a) > 0 from AsignacionTrabajador a where a.sede.id = :sedeId and a.diaSemana = :dia")
    boolean existeEnSede(@Param("sedeId") Long sedeId, @Param("dia") short dia);

    /**
     * Capacidad(sede, fecha): trabajadores activos asignados a la sede ese día de la semana que no tienen ausencia
     * en esa fecha. Que la sede esté activa y atienda ese día lo valida quien llama.
     */
    @Query("""
            select count(a) from AsignacionTrabajador a
            where a.sede.id = :sedeId and a.diaSemana = :dia and a.groomer.activo = true
              and not exists (select 1 from Ausencia x where x.groomer = a.groomer and x.fecha = :fecha)""")
    long contarDisponibles(@Param("sedeId") Long sedeId, @Param("dia") short dia, @Param("fecha") LocalDate fecha);
}
