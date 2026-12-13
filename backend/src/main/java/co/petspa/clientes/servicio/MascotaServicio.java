package co.petspa.clientes.servicio;

import co.petspa.clientes.dominio.Mascota;
import co.petspa.clientes.dominio.TipoImagen;
import co.petspa.clientes.repositorio.MascotaRepositorio;
import co.petspa.compartido.archivos.AlmacenamientoArchivos;
import co.petspa.compartido.archivos.Imagen;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Mascotas (HU-2). Un cliente solo accede a las suyas; una ajena responde como si no existiera. */
@Service
public class MascotaServicio {

    private static final Logger log = LoggerFactory.getLogger(MascotaServicio.class);

    private final MascotaRepositorio mascotas;
    private final ClienteServicio clientes;
    private final AlmacenamientoArchivos archivos;

    MascotaServicio(MascotaRepositorio mascotas, ClienteServicio clientes, AlmacenamientoArchivos archivos) {
        this.mascotas = mascotas;
        this.clientes = clientes;
        this.archivos = archivos;
    }

    @Transactional(readOnly = true)
    public List<Mascota> listar(UsuarioActual usuario, Long clienteId) {
        return mascotas.findByClienteIdAndActivaTrueOrderByNombre(dueno(usuario, clienteId));
    }

    @Transactional
    public Mascota crear(UsuarioActual usuario, Long clienteId, Mascota.Datos datos) {
        return mascotas.save(new Mascota(dueno(usuario, clienteId), datos));
    }

    @Transactional
    public Mascota actualizar(UsuarioActual usuario, Long id, Mascota.Datos datos) {
        Mascota mascota = buscar(usuario, id);
        mascota.actualizar(datos);
        return mascota;
    }

    @Transactional
    public void inactivar(UsuarioActual usuario, Long id) {
        buscar(usuario, id).inactivar();
    }

    @Transactional(readOnly = true)
    public Mascota buscar(UsuarioActual usuario, Long id) {
        return mascotas.findByIdAndActivaTrue(id)
                .filter(m -> !usuario.esCliente()
                        || m.getClienteId().equals(clientes.deUsuario(usuario.id()).getId()))
                .orElseThrow(() -> ErrorNegocio.noEncontrado("la mascota"));
    }

    /**
     * Sin transacción a propósito: subir el archivo tarda y retendría una de las pocas conexiones a la base de
     * datos. La imagen anterior se borra solo cuando la nueva ya quedó registrada.
     */
    public void guardarImagen(UsuarioActual usuario, Long id, TipoImagen tipo, Imagen imagen) {
        Mascota mascota = buscar(usuario, id);
        String anterior = ruta(mascota, tipo);
        String nueva = "mascotas/%d/%s-%s.%s".formatted(id, tipo.name().toLowerCase(Locale.ROOT), UUID.randomUUID(),
                imagen.tipo().extension());
        archivos.guardar(nueva, imagen);
        switch (tipo) {
            case FOTO -> mascotas.guardarRutaFoto(id, nueva);
            case CARNET -> mascotas.guardarRutaCarnet(id, nueva);
        }
        if (anterior != null) {
            try {
                archivos.eliminar(anterior);
            } catch (RuntimeException e) {
                log.warn("No se pudo borrar la imagen reemplazada {}", anterior, e);
            }
        }
    }

    public Imagen leerImagen(UsuarioActual usuario, Long id, TipoImagen tipo) {
        String ruta = ruta(buscar(usuario, id), tipo);
        if (ruta == null) {
            throw ErrorNegocio.noEncontrado("la imagen");
        }
        return Imagen.de(archivos.leer(ruta));
    }

    private static String ruta(Mascota mascota, TipoImagen tipo) {
        return switch (tipo) {
            case FOTO -> mascota.getFotoRuta();
            case CARNET -> mascota.getCarnetRuta();
        };
    }

    private Long dueno(UsuarioActual usuario, Long clienteId) {
        if (usuario.esCliente()) {
            return clientes.deUsuario(usuario.id()).getId();
        }
        if (clienteId == null) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "Indica el cliente dueño de la mascota.");
        }
        return clientes.porId(clienteId).getId();
    }
}
