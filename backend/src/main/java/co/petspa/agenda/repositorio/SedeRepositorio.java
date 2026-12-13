package co.petspa.agenda.repositorio;

import co.petspa.agenda.dominio.Sede;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SedeRepositorio extends JpaRepository<Sede, Long> {

    @EntityGraph(attributePaths = "horarios")
    List<Sede> findByActivaTrueOrderByNombre();

    @EntityGraph(attributePaths = "horarios")
    List<Sede> findAllByOrderByNombre();

    @EntityGraph(attributePaths = "horarios")
    Optional<Sede> findConHorariosById(Long id);

    Optional<Sede> findByNombreIgnoreCase(String nombre);
}
