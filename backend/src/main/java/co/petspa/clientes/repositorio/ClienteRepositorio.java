package co.petspa.clientes.repositorio;

import co.petspa.clientes.dominio.Cliente;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ClienteRepositorio extends JpaRepository<Cliente, Long> {

    Optional<Cliente> findByUsuarioId(Long usuarioId);

    Optional<Cliente> findByTelefono(String telefono);

    /** {@code texto} y {@code telefono} son patrones LIKE ya escapados con '\\'. */
    @Query("""
            select c from Cliente c
            where lower(c.nombre) like :texto escape '\\' or c.telefono like :telefono escape '\\'""")
    Page<Cliente> buscar(String texto, String telefono, Pageable pagina);
}
