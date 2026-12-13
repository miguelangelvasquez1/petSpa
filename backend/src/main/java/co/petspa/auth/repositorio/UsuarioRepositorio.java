package co.petspa.auth.repositorio;

import co.petspa.auth.dominio.Usuario;
import co.petspa.compartido.seguridad.Rol;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UsuarioRepositorio extends JpaRepository<Usuario, Long> {

    /** El correo se guarda siempre normalizado: ver {@link Usuario#normalizarEmail}. */
    Optional<Usuario> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByRol(Rol rol);
}
