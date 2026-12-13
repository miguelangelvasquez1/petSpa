package co.petspa.auth.servicio;

import co.petspa.auth.dominio.Usuario;
import co.petspa.auth.repositorio.UsuarioRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.Rol;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Cuentas del personal que crea el administrador (el registro público solo crea clientes). */
@Service
public class CuentasPersonal {

    private final UsuarioRepositorio usuarios;
    private final CifradorPassword cifrador;

    CuentasPersonal(UsuarioRepositorio usuarios, CifradorPassword cifrador) {
        this.usuarios = usuarios;
        this.cifrador = cifrador;
    }

    /**
     * Cuenta para un trabajador: si el correo ya es de un ADMIN se reutiliza (un administrador también puede atender);
     * si no existe se crea con rol GROOMER y la contraseña inicial, que el trabajador puede cambiar con "Olvidé mi contraseña".
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public Usuario cuentaParaTrabajador(String email, String passwordInicial) {
        String normalizado = Usuario.normalizarEmail(email);
        return usuarios.findByEmail(normalizado).map(existente -> {
            if (existente.getRol() != Rol.ADMIN) {
                throw new ErrorNegocio(CodigoError.CORREO_YA_REGISTRADO,
                        "Ese correo ya pertenece a otra cuenta. Usa uno distinto para el trabajador.");
            }
            return existente;
        }).orElseGet(() -> {
            if (passwordInicial == null || passwordInicial.isBlank()) {
                throw new ErrorNegocio(CodigoError.VALIDACION, "Escribe una contraseña inicial para el trabajador.");
            }
            return usuarios.save(new Usuario(normalizado, cifrador.cifrar(passwordInicial), Rol.GROOMER));
        });
    }
}
