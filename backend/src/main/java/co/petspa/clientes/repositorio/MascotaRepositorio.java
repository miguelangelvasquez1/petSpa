package co.petspa.clientes.repositorio;

import co.petspa.clientes.dominio.Mascota;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface MascotaRepositorio extends JpaRepository<Mascota, Long> {

    List<Mascota> findByClienteIdAndActivaTrueOrderByNombre(Long clienteId);

    Optional<Mascota> findByIdAndActivaTrue(Long id);

    @Transactional
    @Modifying
    @Query("update Mascota m set m.fotoRuta = :ruta, m.actualizadoEn = current_timestamp where m.id = :id")
    void guardarRutaFoto(Long id, String ruta);

    @Transactional
    @Modifying
    @Query("update Mascota m set m.carnetRuta = :ruta, m.actualizadoEn = current_timestamp where m.id = :id")
    void guardarRutaCarnet(Long id, String ruta);
}
