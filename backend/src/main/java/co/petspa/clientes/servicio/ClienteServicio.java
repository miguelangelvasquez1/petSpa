package co.petspa.clientes.servicio;

import co.petspa.clientes.dominio.CambioAlerta;
import co.petspa.clientes.dominio.Cliente;
import co.petspa.clientes.repositorio.CambioAlertaRepositorio;
import co.petspa.clientes.repositorio.ClienteRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Propietarios (REQ-1). */
@Service
public class ClienteServicio {

    private final ClienteRepositorio clientes;
    private final CambioAlertaRepositorio cambiosAlerta;
    private final String versionPolitica;

    ClienteServicio(ClienteRepositorio clientes, CambioAlertaRepositorio cambiosAlerta,
            @Value("${petspa.politica-datos.version}") String versionPolitica) {
        this.clientes = clientes;
        this.cambiosAlerta = cambiosAlerta;
        this.versionPolitica = versionPolitica;
    }

    /** Solo se llama cuando la persona ya aceptó la política de datos en el registro (REQ-19). */
    @Transactional
    public void registrarConCuenta(Long usuarioId, String nombre, String telefono, boolean aceptaWhatsapp) {
        exigirTelefonoLibre(telefono, null);
        Cliente cliente = new Cliente(nombre, telefono, null, aceptaWhatsapp);
        cliente.vincularCuenta(usuarioId, versionPolitica, OffsetDateTime.now());
        clientes.saveAndFlush(cliente);
    }

    /** Cliente atendido por WhatsApp o en el local, sin cuenta. {@code autorId}: quien lo registra (HU-18). */
    @Transactional
    public Cliente registrarSinCuenta(Long autorId, String nombre, String telefono, String direccion,
            boolean aceptaWhatsapp, boolean propietarioComplicado) {
        exigirTelefonoLibre(telefono, null);
        Cliente cliente = clientes.saveAndFlush(new Cliente(nombre, telefono, direccion, aceptaWhatsapp));
        marcarComplicado(cliente, propietarioComplicado, autorId);
        return cliente;
    }

    @Transactional
    public Cliente actualizarPerfil(Long usuarioId, String nombre, String telefono, String direccion,
            boolean aceptaWhatsapp) {
        Cliente cliente = deUsuario(usuarioId);
        exigirTelefonoLibre(telefono, cliente.getId());
        cliente.actualizar(nombre, telefono, direccion, aceptaWhatsapp);
        return clientes.saveAndFlush(cliente);
    }

    @Transactional
    public Cliente actualizar(Long autorId, Long id, String nombre, String telefono, String direccion,
            boolean aceptaWhatsapp, boolean propietarioComplicado) {
        Cliente cliente = porId(id);
        exigirTelefonoLibre(telefono, id);
        cliente.actualizar(nombre, telefono, direccion, aceptaWhatsapp);
        marcarComplicado(cliente, propietarioComplicado, autorId);
        return clientes.saveAndFlush(cliente);
    }

    /** HU-18: marca o quita «propietario complicado» y deja constancia de la fecha y el autor. */
    @Transactional
    public Cliente marcarComplicado(Long autorId, Long id, boolean propietarioComplicado) {
        Cliente cliente = porId(id);
        marcarComplicado(cliente, propietarioComplicado, autorId);
        return clientes.saveAndFlush(cliente);
    }

    private void marcarComplicado(Cliente cliente, boolean valor, Long autorId) {
        if (cliente.marcarComplicado(valor)) {
            cambiosAlerta.save(CambioAlerta.deCliente(cliente.getId(), valor, autorId));
        }
    }

    @Transactional(readOnly = true)
    public Cliente porId(Long id) {
        return clientes.findById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("al cliente"));
    }

    @Transactional(readOnly = true)
    public Cliente deUsuario(Long usuarioId) {
        return clientes.findByUsuarioId(usuarioId).orElseThrow(() -> ErrorNegocio.noEncontrado("tu perfil"));
    }

    @Transactional(readOnly = true)
    public Optional<String> nombreDeUsuario(Long usuarioId) {
        return clientes.findByUsuarioId(usuarioId).map(Cliente::getNombre);
    }

    /** Busca por parte del nombre o del teléfono; el teléfono se puede escribir con espacios o guiones. */
    @Transactional(readOnly = true)
    public Page<Cliente> buscar(String texto, Pageable pagina) {
        String limpio = texto.strip();
        String digitos = limpio.replaceAll("[\\s()+-]", "");
        String telefono = digitos.matches("\\d{3,}") ? "%" + digitos + "%" : "";
        return clientes.buscar("%" + escapar(limpio.toLowerCase(Locale.ROOT)) + "%", telefono, pagina);
    }

    private static String escapar(String texto) {
        return texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private void exigirTelefonoLibre(String telefono, Long idPropio) {
        clientes.findByTelefono(telefono).filter(c -> !c.getId().equals(idPropio)).ifPresent(c -> {
            throw new ErrorNegocio(CodigoError.TELEFONO_YA_REGISTRADO,
                    "Ese celular ya está registrado en PetSpa. Verifica el número o comunícate con la peluquería.");
        });
    }
}
