package co.petspa.notificaciones.servicio;

import co.petspa.auth.dominio.Usuario;
import co.petspa.auth.repositorio.UsuarioRepositorio;
import co.petspa.citas.dominio.Cita;
import co.petspa.clientes.dominio.Cliente;
import co.petspa.clientes.repositorio.ClienteRepositorio;
import co.petspa.notificaciones.dominio.CanalNotificacion;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * A quién y por dónde se avisa. WhatsApp si el cliente lo aceptó (REQ-19); si no, o como respaldo de un WhatsApp
 * fallido, el correo de su cuenta (REQ-8). Un cliente registrado por el personal sin cuenta no tiene correo.
 */
@Component
class Destinatarios {

    private final ClienteRepositorio clientes;
    private final UsuarioRepositorio usuarios;
    private final CanalMensajeria mensajeria;

    Destinatarios(ClienteRepositorio clientes, UsuarioRepositorio usuarios, CanalMensajeria mensajeria) {
        this.clientes = clientes;
        this.usuarios = usuarios;
        this.mensajeria = mensajeria;
    }

    record Destino(CanalNotificacion canal, String valor) {
    }

    Optional<Destino> principal(Cita cita) {
        Optional<Cliente> cliente = cliente(cita);
        if (cliente.map(Cliente::isAceptaWhatsapp).orElse(false)) {
            CanalNotificacion canal = "MANUAL".equals(mensajeria.nombre()) ? CanalNotificacion.MANUAL
                    : CanalNotificacion.WHATSAPP;
            return Optional.of(new Destino(canal, cliente.get().getTelefono()));
        }
        return correo(cita);
    }

    Optional<Destino> correo(Cita cita) {
        return cliente(cita).map(Cliente::getUsuarioId).flatMap(usuarios::findById).map(Usuario::getEmail)
                .map(email -> new Destino(CanalNotificacion.EMAIL, email));
    }

    Optional<String> telefono(Cita cita) {
        return cliente(cita).map(Cliente::getTelefono);
    }

    private Optional<Cliente> cliente(Cita cita) {
        return clientes.findById(cita.getMascota().getClienteId());
    }
}
