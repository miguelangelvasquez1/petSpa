package co.petspa.citas.servicio;

import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.repositorio.SedeRepositorio;
import co.petspa.citas.dominio.CanalCita;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.CitaServicio;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.dominio.TransicionInvalida;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.clientes.servicio.MascotaServicio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import co.petspa.configuracion.dominio.ClaveParametro;
import co.petspa.configuracion.servicio.Parametros;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reserva de citas en línea (HU-5) o por el personal a nombre del cliente (HU-6), con indicaciones (HU-16), y su
 * reprogramación o cancelación (HU-7).
 */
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
    private final ConsultaCitas consulta;
    private final Parametros parametros;
    private final ApplicationEventPublisher eventos;

    ReservaServicio(MascotaServicio mascotas, SedeRepositorio sedes, CitaRepositorio citas,
            DisponibilidadServicio disponibilidad, JdbcTemplate jdbc, ConsultaCitas consulta, Parametros parametros,
            ApplicationEventPublisher eventos) {
        this.mascotas = mascotas;
        this.sedes = sedes;
        this.citas = citas;
        this.disponibilidad = disponibilidad;
        this.jdbc = jdbc;
        this.consulta = consulta;
        this.parametros = parametros;
        this.eventos = eventos;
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
        exigirCarnet(usuario, mascota, inicio.toLocalDate());
        if (usuario.esCliente() && !disponibilidad.esVisible(inicio.toLocalDate())) {
            throw noDisponible();
        }

        bloquear(sede.getId(), inicio.toLocalDate());
        List<LocalDateTime> libres = disponibilidad.franjas(sede.getId(), inicio.toLocalDate(),
                cotizacion.duracionMin(), disponibilidad.noAntesDe(usuario));
        if (!libres.contains(inicio)) {
            throw noDisponible();
        }
        Cita cita = new Cita(codigoNuevo(), mascota, sede, usuario.id(), canal,
                inicio.atZone(disponibilidad.zona()).toOffsetDateTime(), cotizacion.lineas(), p.indicaciones());
        citas.saveAndFlush(cita);
        eventos.publishEvent(new CitaEvento(cita.getId(), CitaEvento.Tipo.RESERVADA));
        return cita;
    }

    /**
     * HU-7: mueve una cita confirmada a otra hora (y, si se indica, a otra sede) con los mismos servicios. El cliente
     * necesita la anticipación ANTICIPACION_CANCELAR_H y una franja visible; el personal no tiene esas restricciones.
     */
    @Transactional
    public Cita reprogramar(UsuarioActual usuario, Long citaId, Long sedeId, OffsetDateTime nuevoInicio) {
        Cita cita = consulta.buscar(usuario, citaId);
        if (cita.getEstado() != EstadoCita.CONFIRMADA) {
            throw new TransicionInvalida("Solo se puede reprogramar una cita confirmada.");
        }
        exigirPlazo(usuario, cita);
        mascotaAgendable(usuario, cita.getMascota().getId());
        Sede sede = sedeId == null ? cita.getSede() : sedes.findById(sedeId).filter(Sede::isActiva)
                .orElseThrow(() -> ErrorNegocio.noEncontrado("la sede"));
        LocalDateTime inicio = nuevoInicio.atZoneSameInstant(disponibilidad.zona()).toLocalDateTime();
        if (usuario.esCliente() && !disponibilidad.esVisible(inicio.toLocalDate())) {
            throw noDisponible();
        }
        exigirCarnet(usuario, cita.getMascota(), inicio.toLocalDate());
        int duracion = cita.getServicios().stream().mapToInt(CitaServicio::getDuracionMin).sum();
        bloquear(sede.getId(), inicio.toLocalDate());
        List<LocalDateTime> libres = disponibilidad.franjas(sede.getId(), inicio.toLocalDate(), duracion,
                disponibilidad.noAntesDe(usuario), cita.getId());
        if (!libres.contains(inicio)) {
            throw noDisponible();
        }
        cita.reprogramar(sede, inicio.atZone(disponibilidad.zona()).toOffsetDateTime());
        citas.saveAndFlush(cita);
        eventos.publishEvent(new CitaEvento(cita.getId(), CitaEvento.Tipo.REPROGRAMADA));
        return cita;
    }

    /**
     * HU-19: con CARNET_BLOQUEA_AGENDA = true, el cliente no agenda en línea si la vacunación o la desparasitación
     * estará vencida el día de la cita (422 CARNET_VENCIDO). Si el parámetro es false o está pendiente, solo se advierte
     * al personal en la ficha. El personal sí puede agendar: revisa el carnet en el local.
     */
    private void exigirCarnet(UsuarioActual usuario, Mascota mascota, LocalDate dia) {
        if (!usuario.esCliente() || !parametros.booleano(ClaveParametro.CARNET_BLOQUEA_AGENDA).orElse(false)) {
            return;
        }
        boolean vencida = Stream.of(mascota.getVacunacionVence(), mascota.getDesparasitacionVence())
                .anyMatch(vence -> vence != null && vence.isBefore(dia));
        if (vencida) {
            throw new ErrorNegocio(CodigoError.CARNET_VENCIDO, "El carnet de vacunación o desparasitación de "
                    + mascota.getNombre() + " estará vencido ese día. Actualiza las fechas en la ficha de la mascota o "
                    + "escríbenos por WhatsApp.");
        }
    }

    /** HU-7: el cliente cancela con la anticipación ANTICIPACION_CANCELAR_H; el personal, mientras esté confirmada. */
    @Transactional
    public Cita cancelar(UsuarioActual usuario, Long citaId, String motivo) {
        Cita cita = consulta.buscar(usuario, citaId);
        if (cita.getEstado() == EstadoCita.CONFIRMADA) {
            exigirPlazo(usuario, cita);
        }
        cita.cancelar(motivo);
        citas.saveAndFlush(cita);
        eventos.publishEvent(new CitaEvento(cita.getId(), CitaEvento.Tipo.CANCELADA));
        return cita;
    }

    /** Fuera de plazo el cliente debe escribir por WhatsApp (422 FUERA_DE_PLAZO_CANCELACION). */
    private void exigirPlazo(UsuarioActual usuario, Cita cita) {
        if (!usuario.esCliente()) {
            return;
        }
        int horas = parametros.enteroRequerido(ClaveParametro.ANTICIPACION_CANCELAR_H);
        if (OffsetDateTime.now(disponibilidad.zona()).isAfter(cita.getInicio().minusHours(horas))) {
            throw new ErrorNegocio(CodigoError.FUERA_DE_PLAZO_CANCELACION, "Faltan menos de " + horas
                    + " horas para la cita: escríbenos por WhatsApp para cambiarla o cancelarla.");
        }
    }

    /** Dos reservas simultáneas en la misma sede y fecha se atienden una tras otra; la segunda vuelve a contar. */
    private void bloquear(Long sedeId, LocalDate fecha) {
        jdbc.query("select pg_advisory_xact_lock(?, ?)", rs -> null, sedeId.intValue(), (int) fecha.toEpochDay());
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
