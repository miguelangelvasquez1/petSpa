package co.petspa.auth.servicio;

import co.petspa.auth.dominio.Usuario;
import co.petspa.auth.repositorio.UsuarioRepositorio;
import co.petspa.compartido.seguridad.Rol;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Crea el primer administrador con ADMIN_EMAIL y ADMIN_PASSWORD, porque el registro público solo crea clientes.
 * Si ya existe algún ADMIN no hace nada, así que las variables se pueden borrar después del primer arranque.
 */
@Component
class AdminInicial implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminInicial.class);

    private final UsuarioRepositorio usuarios;
    private final CifradorPassword cifrador;
    private final String email;
    private final String password;

    AdminInicial(UsuarioRepositorio usuarios, CifradorPassword cifrador,
            @Value("${petspa.admin-inicial.email}") String email,
            @Value("${petspa.admin-inicial.password}") String password) {
        this.usuarios = usuarios;
        this.cifrador = cifrador;
        this.email = email;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (usuarios.existsByRol(Rol.ADMIN)) {
            return;
        }
        if (email.isBlank() || password.isBlank()) {
            log.warn("No hay ningún administrador. Define ADMIN_EMAIL y ADMIN_PASSWORD para crear el primero");
            return;
        }
        usuarios.save(new Usuario(email, cifrador.cifrar(password), Rol.ADMIN));
        log.info("Administrador inicial creado");
    }
}
