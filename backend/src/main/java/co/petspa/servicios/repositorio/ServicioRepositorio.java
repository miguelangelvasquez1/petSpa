package co.petspa.servicios.repositorio;

import co.petspa.servicios.dominio.Servicio;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ServicioRepositorio extends JpaRepository<Servicio, Long> {

    @EntityGraph(attributePaths = "tarifas")
    List<Servicio> findByActivoTrueOrderByNombre();

    @EntityGraph(attributePaths = "tarifas")
    List<Servicio> findAllByOrderByNombre();

    @EntityGraph(attributePaths = "tarifas")
    Optional<Servicio> findConTarifasById(Long id);

    Optional<Servicio> findByNombreIgnoreCase(String nombre);

    @EntityGraph(attributePaths = "tarifas")
    List<Servicio> findConTarifasByIdIn(Collection<Long> ids);
}
