package co.petspa.citas.servicio;

import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.repositorio.SedeRepositorio;
import co.petspa.citas.dominio.CanalCita;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.clientes.servicio.MascotaServicio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reserva de citas en línea (HU-5) o por el personal a nombre del cliente (HU-6), con indicaciones (HU-16). */
@Service
public class ReservaServicio {

    // Sin 0/O ni 1/I, para dictarlo sin confusiones en el check-in.
    private static final String ALFABETO = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final SecureRandom AZAR = new SecureRandom();

    private final MascotaServicio mascotas;
    private final SedeRepositorio sedes;
    private final CitaRepositorio citas;
    private final DisponibilidadServicio disponibilidad;
    private final JdbcTemplate jdbc;

    ReservaServicio(MascotaServicio mascotas, SedeRepositorio sedes, CitaRepositorio citas,
            DisponibilidadServicio disponibilidad, JdbcTemplate jdbc) {
        this.mascotas = mascotas;
        this.sedes = sedes;
        this.citas = citas;
        this.disponibilidad = disponibilidad;
        this.jdbc = jdbc;
    }

    public record Peticion(Long mascotaId, List<Long> servicioIds, Long sedeId, OffsetDateTime inicio,
            String indicaciones, CanalCita canal) {
    }

    /** Mascota del usuario (404 si es ajena) y que se pueda agendar en línea. */
    @Transactional(readOnly = true)
    public Mascota mascotaAgendable(UsuarioActual usuario, Long mascotaId) {
        Mascota mascota = mascotas.buscar(usuario, mascotaId);
        // La alerta interna no se revela: el mensaje no dice por qué (Ley 1581, REQ-24).
        if (usuario.esCliente() && mascota.isNoAdmitir()) {
            throw new ErrorNegocio(CodigoError.MASCOTA_NO_ADMITIDA,
                    "No es posible agendar en línea para esta mascota. Escríbenos por WhatsApp.");
        }
        return mascota;
    }

    @Transactional
    public Cita reservar(UsuarioActual usuario, Peticion p) {
        CanalCita canal = canal(usuario, p.canal());
        Mascota mascota = mascotaAgendable(usuario, p.mascotaId());
        Cotizacion cotizacion = disponibilidad.cotizar(mascota, p.servicioIds());
        Sede sede = sedes.findById(p.sedeId()).filter(Sede::isActiva)
                .orElseThrow(() -> ErrorNegocio.noEncontrado("la sede"));
        LocalDateTime inicio = p.inicio().atZoneSameInstant(disponibilidad.zona()).toLocalDateTime();
        if (usuario.esCliente() && !disponibilidad.esVisible(inicio.toLocalDate())) {
            throw noDisponible();
        }

        // Dos reservas simultáneas en la misma sede y fecha se atienden una tras otra; la segunda vuelve a contar.
        jdbc.query("select pg_advisory_xact_lock(?, ?)", rs -> null, sede.getId().intValue(),
                (int) inicio.toLocalDate().toEpochDay());
        List<LocalDateTime> libres = disponibilidad.franjas(sede.getId(), inicio.toLocalDate(),
                cotizacion.duracionMin(), disponibilidad.noAntesDe(usuario));
        if (!libres.contains(inicio)) {
            throw noDisponible();
        }
        Cita cita = new Cita(codigoNuevo(), mascota, sede, usuario.id(), canal,
                inicio.atZone(disponibilidad.zona()).toOffsetDateTime(), cotizacion.lineas(), p.indicaciones());
        return citas.saveAndFlush(cita);
    }

    private static CanalCita canal(UsuarioActual usuario, CanalCita pedido) {
        if (usuario.esCliente()) {
            return CanalCita.EN_LINEA;
        }
        if (pedido == null || pedido == CanalCita.EN_LINEA) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "Indica si la cita llegó por WhatsApp o en el local.");
        }
        return pedido;
    }

    private static ErrorNegocio noDisponible() {
        return new ErrorNegocio(CodigoError.FRANJA_NO_DISPONIBLE,
                "Esa hora ya no está disponible. Elige otra de las que te mostramos.");
    }

    private String codigoNuevo() {
        String codigo;
        do {
            StringBuilder sb = new StringBuilder("PS-");
            for (int i = 0; i < 4; i++) {
                sb.append(ALFABETO.charAt(AZAR.nextInt(ALFABETO.length())));
            }
            codigo = sb.toString();
        } while (citas.existsByCodigo(codigo));
        return codigo;
    }
}
