package co.petspa.notificaciones.repositorio;

import co.petspa.notificaciones.dominio.PlantillaMensaje;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlantillaRepositorio extends JpaRepository<PlantillaMensaje, Long> {

    Optional<PlantillaMensaje> findByTipo(TipoPlantilla tipo);

    List<PlantillaMensaje> findAllByOrderById();
}
