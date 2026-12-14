package co.petspa.configuracion.repositorio;

import co.petspa.configuracion.dominio.Parametro;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ParametroRepositorio extends JpaRepository<Parametro, String> {

    List<Parametro> findAllByOrderByClave();
}
