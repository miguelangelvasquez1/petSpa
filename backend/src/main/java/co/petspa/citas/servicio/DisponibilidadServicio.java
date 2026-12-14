package co.petspa.citas.servicio;

import co.petspa.agenda.servicio.CapacidadServicio;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.compartido.dominio.Tamano;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import co.petspa.servicios.dominio.Servicio;
import co.petspa.servicios.servicio.CatalogoServicio;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Días y franjas que se ofrecen al agendar en una sede (HU-5). */
@Service
public class DisponibilidadServicio {

    private static final String[] TAMANOS = {"pequeño", "mediano", "grande"};

    private final CapacidadServicio capacidad;
    private final CitaRepositorio citas;
    private final CatalogoServicio catalogo;
    private final ZoneId zona;
    private final int anticipacionMinimaMin;
    private final int diasVisibles;

    DisponibilidadServicio(CapacidadServicio capacidad, CitaRepositorio citas, CatalogoServicio catalogo,
            @Value("${petspa.zona-horaria}") ZoneId zona,
            @Value("${petspa.agenda.anticipacion-minima-min}") int anticipacionMinimaMin,
            @Value("${petspa.agenda.dias-visibles}") int diasVisibles) {
        this.capacidad = capacidad;
        this.citas = citas;
        this.catalogo = catalogo;
        this.zona = zona;
        this.anticipacionMinimaMin = anticipacionMinimaMin;
        this.diasVisibles = diasVisibles;
    }

    /** Valida que los servicios existan, estén activos y tengan tarifa para el tamaño de la mascota. */
    @Transactional(readOnly = true)
    public Cotizacion cotizar(Mascota mascota, List<Long> servicioIds) {
        List<Long> ids = new ArrayList<>(new LinkedHashSet<>(servicioIds));
        Map<Long, Servicio> porId = catalogo.activosConTarifas(ids).stream()
                .collect(Collectors.toMap(Servicio::getId, Function.identity()));
        Tamano tamano = mascota.getTamano();
        List<Cita.Linea> lineas = ids.stream().map(id -> {
            Servicio servicio = porId.get(id);
            if (servicio == null) {
                throw ErrorNegocio.noEncontrado("uno de los servicios elegidos");
            }
            return servicio.tarifa(tamano).map(t -> new Cita.Linea(servicio, t.getDuracionMin(), t.getValor()))
                    .orElseThrow(() -> new ErrorNegocio(CodigoError.PARAMETRO_PENDIENTE, "El servicio \""
                            + servicio.getNombre() + "\" aún no tiene precio para mascotas de tamaño "
                            + TAMANOS[tamano.ordinal()] + ". Elige otro o escríbenos por WhatsApp."));
        }).toList();
        return new Cotizacion(lineas);
    }

    /** Lo más temprano que puede empezar una cita: el cliente necesita anticipación; el personal no. */
    public LocalDateTime noAntesDe(UsuarioActual usuario) {
        LocalDateTime ahora = LocalDateTime.now(zona);
        return usuario.esCliente() ? ahora.plusMinutes(anticipacionMinimaMin) : ahora;
    }

    /** Días visibles para el cliente: de hoy en adelante, {@code dias-visibles} días. */
    public List<LocalDate> diasVisibles() {
        LocalDate hoy = LocalDate.now(zona);
        return hoy.datesUntil(hoy.plusDays(diasVisibles)).toList();
    }

    public boolean esVisible(LocalDate fecha) {
        return diasVisibles().contains(fecha);
    }

    @Transactional(readOnly = true)
    public List<LocalDate> diasConCupo(Long sedeId, int duracionMin, LocalDateTime noAntesDe) {
        return diasVisibles().stream().filter(d -> !franjas(sedeId, d, duracionMin, noAntesDe).isEmpty()).toList();
    }

    @Transactional(readOnly = true)
    public List<LocalDateTime> franjas(Long sedeId, LocalDate fecha, int duracionMin, LocalDateTime noAntesDe) {
        return capacidad.jornada(sedeId, fecha).filter(j -> j.capacidad() > 0).map(j -> {
            var desde = fecha.atStartOfDay(zona).toOffsetDateTime();
            List<CalculoFranjas.Ocupacion> ocupadas = citas.ocupando(sedeId, desde, desde.plusDays(1),
                    EstadoCita.LIBERAN_CUPO).stream()
                    .map(c -> new CalculoFranjas.Ocupacion(c.getInicio().atZoneSameInstant(zona).toLocalDateTime(),
                            c.getFin().atZoneSameInstant(zona).toLocalDateTime()))
                    .toList();
            return CalculoFranjas.franjas(fecha, j.horario().getHoraApertura(), j.horario().getHoraCierre(),
                    duracionMin, j.capacidad(), ocupadas, noAntesDe);
        }).orElse(List.of());
    }

    public ZoneId zona() {
        return zona;
    }
}
