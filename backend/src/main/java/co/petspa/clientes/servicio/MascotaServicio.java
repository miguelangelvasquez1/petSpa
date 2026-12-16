package co.petspa.clientes.servicio;

import co.petspa.clientes.dominio.Alerta;
import co.petspa.clientes.dominio.CambioAlerta;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.clientes.dominio.TipoImagen;
import co.petspa.clientes.repositorio.CambioAlertaRepositorio;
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
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Mascotas (HU-2). Un cliente solo accede a las suyas; una ajena responde como si no existiera. */
@Service
public class MascotaServicio {

    private static final Logger log = LoggerFactory.getLogger(MascotaServicio.class);
    private static final int CLAVE_BLOQUEO = 2; // espacio de bloqueos de «límites por cliente»

    private final MascotaRepositorio mascotas;
    private final ClienteServicio clientes;
    private final AlmacenamientoArchivos archivos;
    private final CambioAlertaRepositorio cambiosAlerta;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaccion;
    private final int maxMascotas;
    private final int maxFotos;

    MascotaServicio(MascotaRepositorio mascotas, ClienteServicio clientes, AlmacenamientoArchivos archivos,
            CambioAlertaRepositorio cambiosAlerta, JdbcTemplate jdbc, TransactionTemplate transaccion,
            @Value("${petspa.limites-cliente.mascotas}") int maxMascotas,
            @Value("${petspa.limites-cliente.fotos}") int maxFotos) {
        this.mascotas = mascotas;
        this.clientes = clientes;
        this.archivos = archivos;
        this.cambiosAlerta = cambiosAlerta;
        this.jdbc = jdbc;
        this.transaccion = transaccion;
        this.maxMascotas = maxMascotas;
        this.maxFotos = maxFotos;
    }

    @Transactional(readOnly = true)
    public List<Mascota> listar(UsuarioActual usuario, Long clienteId) {
        return mascotas.findByClienteIdAndActivaTrueOrderByNombre(dueno(usuario, clienteId));
    }

    @Transactional
    public Mascota crear(UsuarioActual usuario, Long clienteId, Mascota.Datos datos) {
        Long dueno = dueno(usuario, clienteId);
        bloquearCliente(dueno);
        if (mascotas.countByClienteIdAndActivaTrue(dueno) >= maxMascotas) {
            throw new ErrorNegocio(CodigoError.LIMITE_ALCANZADO,
                    "Puedes registrar hasta %d mascotas. Elimina una para agregar otra.".formatted(maxMascotas));
        }
        return mascotas.save(new Mascota(dueno, datos));
    }

    @Transactional
    public Mascota actualizar(UsuarioActual usuario, Long id, Mascota.Datos datos) {
        Mascota mascota = buscar(usuario, id);
        mascota.actualizar(datos);
        return mascota;
    }

    /**
     * HU-18: marca o quita «agresiva» y «no admitir» (solo personal; un valor nulo no cambia). Cada cambio queda
     * registrado con fecha y autor.
     */
    @Transactional
    public Mascota marcarAlertas(UsuarioActual autor, Long id, Boolean agresiva, Boolean noAdmitir) {
        Mascota mascota = buscar(autor, id);
        if (agresiva != null && mascota.marcarAgresiva(agresiva)) {
            cambiosAlerta.save(CambioAlerta.deMascota(id, Alerta.AGRESIVA, agresiva, autor.id()));
        }
        if (noAdmitir != null && mascota.marcarNoAdmitir(noAdmitir)) {
            cambiosAlerta.save(CambioAlerta.deMascota(id, Alerta.NO_ADMITIR, noAdmitir, autor.id()));
        }
        return mascota;
    }

    @Transactional
    public void inactivar(UsuarioActual usuario, Long id) {
        Mascota mascota = buscar(usuario, id);
        String foto = mascota.getFotoRuta();
        mascota.inactivar();
        borrarSilencioso(foto);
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
        if (anterior == null) {
            verificarCupoFotos(mascota.getClienteId()); // falla rápido, antes de subir nada
        }
        String nueva = "mascotas/%d/%s-%s.%s".formatted(id, tipo.name().toLowerCase(Locale.ROOT), UUID.randomUUID(),
                imagen.tipo().extension());
        archivos.guardar(nueva, imagen);
        try {
            // Con el cliente bloqueado se vuelve a contar: dos subidas simultáneas no pueden pasarse del tope.
            transaccion.executeWithoutResult(estado -> {
                if (anterior == null) {
                    bloquearCliente(mascota.getClienteId());
                    verificarCupoFotos(mascota.getClienteId());
                }
                switch (tipo) {
                    case FOTO -> mascotas.guardarRutaFoto(id, nueva);
                }
            });
        } catch (RuntimeException e) {
            borrarSilencioso(nueva); // no deja un archivo huérfano en el almacenamiento
            throw e;
        }
        borrarSilencioso(anterior);
    }

    private void verificarCupoFotos(Long clienteId) {
        if (mascotas.countByClienteIdAndActivaTrueAndFotoRutaIsNotNull(clienteId) >= maxFotos) {
            throw new ErrorNegocio(CodigoError.LIMITE_ALCANZADO,
                    "Puedes tener fotos de hasta %d mascotas. Cambia la foto de una de ellas.".formatted(maxFotos));
        }
    }

    private void borrarSilencioso(String ruta) {
        if (ruta == null) {
            return;
        }
        try {
            archivos.eliminar(ruta);
        } catch (RuntimeException e) {
            log.warn("No se pudo borrar el archivo {}", ruta, e);
        }
    }

    /** Dos peticiones del mismo cliente se atienden una tras otra, hasta el fin de la transacción en curso. */
    private void bloquearCliente(Long clienteId) {
        jdbc.query("select pg_advisory_xact_lock(?, ?)", rs -> null, CLAVE_BLOQUEO, clienteId.intValue());
    }

    /** Identifica la versión de la imagen sin descargarla: la ruta lleva un UUID nuevo en cada subida. */
    public String versionImagen(UsuarioActual usuario, Long id, TipoImagen tipo) {
        String ruta = ruta(buscar(usuario, id), tipo);
        if (ruta == null) {
            throw ErrorNegocio.noEncontrado("la imagen");
        }
        return UUID.nameUUIDFromBytes(ruta.getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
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
