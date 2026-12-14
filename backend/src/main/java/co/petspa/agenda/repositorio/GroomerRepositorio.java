package co.petspa.agenda.repositorio;

import co.petspa.agenda.dominio.Groomer;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GroomerRepositorio extends JpaRepository<Groomer, Long> {

    @EntityGraph(attributePaths = "usuario")
    List<Groomer> findAllByOrderByNombre();

    @EntityGraph(attributePaths = "usuario")
    Optional<Groomer> findConUsuarioById(Long id);

    boolean existsByUsuarioId(Long usuarioId);

    Optional<Groomer> findByUsuarioId(Long usuarioId);

    List<Groomer> findByUsuarioIdIn(Collection<Long> usuarioIds);
}
