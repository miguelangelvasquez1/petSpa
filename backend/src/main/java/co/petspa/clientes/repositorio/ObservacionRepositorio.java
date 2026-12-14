package co.petspa.clientes.repositorio;

import co.petspa.clientes.dominio.Observacion;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ObservacionRepositorio extends JpaRepository<Observacion, Long> {

    List<Observacion> findByMascotaIdOrderByCreadoEnDescIdDesc(Long mascotaId);
}
