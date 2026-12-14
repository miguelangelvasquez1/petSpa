package co.petspa.clientes.repositorio;

import co.petspa.clientes.dominio.CambioAlerta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CambioAlertaRepositorio extends JpaRepository<CambioAlerta, Long> {

    /** Cambios de la mascota y de su propietario, del más reciente al más antiguo. */
    @Query("""
            select c from CambioAlerta c where c.mascotaId = :mascotaId or c.clienteId = :clienteId
            order by c.creadoEn desc, c.id desc""")
    List<CambioAlerta> deMascotaYDueno(@Param("mascotaId") Long mascotaId, @Param("clienteId") Long clienteId);
}
