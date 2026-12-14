package co.petspa.reportes.servicio;

import co.petspa.citas.dominio.EstadoCita;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.reportes.repositorio.ReporteRepositorio;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * HU-11: citas atendidas, canceladas e ingresos por periodo, por estado, sede y trabajador. Los ingresos son
 * estimados: salen del valor congelado al reservar (tarifa por tamaño), no de pagos registrados.
 * <ul>
 * <li>Atendidas: ENTREGADA. Sus valores suman los ingresos estimados.</li>
 * <li>En curso: CONFIRMADA, RECIBIDA, EN_ATENCION y LISTA_PARA_RECOGER. Sus valores suman los ingresos por
 * realizar.</li>
 * <li>Canceladas (CANCELADA) y no asistió (NO_ASISTIO) no suman ingresos.</li>
 * </ul>
 */
@Service
public class ReporteServicio {

    public static final int MAXIMO_DIAS = 366;
    private static final Set<EstadoCita> EN_CURSO = Set.of(EstadoCita.CONFIRMADA, EstadoCita.RECIBIDA,
            EstadoCita.EN_ATENCION, EstadoCita.LISTA_PARA_RECOGER);

    private final ReporteRepositorio consultas;
    private final ZoneId zona;

    ReporteServicio(ReporteRepositorio consultas, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.consultas = consultas;
        this.zona = zona;
    }

    /** Conteos e ingresos de un grupo (todo el periodo, una sede o un trabajador). */
    public record Totales(long citas, long atendidas, long enCurso, long canceladas, long noAsistio,
            BigDecimal ingresosEstimados, BigDecimal ingresosPorRealizar) {

        static Totales de(Map<EstadoCita, Long> conteos, Map<EstadoCita, BigDecimal> valores) {
            long citas = 0;
            long enCurso = 0;
            BigDecimal porRealizar = BigDecimal.ZERO;
            for (EstadoCita e : EstadoCita.values()) {
                long n = conteos.getOrDefault(e, 0L);
                citas += n;
                if (EN_CURSO.contains(e)) {
                    enCurso += n;
                    porRealizar = porRealizar.add(valores.getOrDefault(e, BigDecimal.ZERO));
                }
            }
            return new Totales(citas, cuenta(conteos, EstadoCita.ENTREGADA), enCurso,
                    cuenta(conteos, EstadoCita.CANCELADA), cuenta(conteos, EstadoCita.NO_ASISTIO),
                    valores.getOrDefault(EstadoCita.ENTREGADA, BigDecimal.ZERO).setScale(2), porRealizar.setScale(2));
        }

        private static long cuenta(Map<EstadoCita, Long> conteos, EstadoCita e) {
            return conteos.getOrDefault(e, 0L);
        }
    }

    public record PorEstado(EstadoCita estado, long citas, BigDecimal valor) {
    }

    public record Grupo(Long id, String nombre, Totales totales) {
    }

    public record Reporte(LocalDate desde, LocalDate hasta, Long sedeId, Totales totales, List<PorEstado> porEstado,
            List<Grupo> porSede, List<Grupo> porTrabajador) {
    }

    /** {@code desde} y {@code hasta} inclusive, en la zona del negocio; máximo {@value #MAXIMO_DIAS} días. */
    @Transactional(readOnly = true)
    public Reporte citas(LocalDate desde, LocalDate hasta, Long sedeId) {
        if (hasta.isBefore(desde)) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "La fecha final no puede ser anterior a la inicial.");
        }
        if (ChronoUnit.DAYS.between(desde, hasta) + 1 > MAXIMO_DIAS) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "El periodo puede ser de máximo " + MAXIMO_DIAS + " días.");
        }
        OffsetDateTime inicio = desde.atStartOfDay(zona).toOffsetDateTime();
        OffsetDateTime fin = hasta.plusDays(1).atStartOfDay(zona).toOffsetDateTime();

        Map<EstadoCita, Long> conteos = new EnumMap<>(EstadoCita.class);
        Map<EstadoCita, BigDecimal> valores = new EnumMap<>(EstadoCita.class);
        List<PorEstado> porEstado = new ArrayList<>();
        Map<EstadoCita, ReporteRepositorio.PorEstado> filas = new EnumMap<>(EstadoCita.class);
        consultas.porEstado(inicio, fin, sedeId).forEach(f -> filas.put(f.estado(), f));
        for (EstadoCita e : EstadoCita.values()) {
            var f = filas.get(e);
            long n = f == null ? 0 : f.citas();
            BigDecimal v = f == null ? BigDecimal.ZERO : f.valor();
            conteos.put(e, n);
            valores.put(e, v);
            porEstado.add(new PorEstado(e, n, v.setScale(2)));
        }

        Acumulador sedes = new Acumulador();
        consultas.porSede(inicio, fin, sedeId).forEach(f -> sedes.sumar(f.sedeId(), f.sede(), f.estado(), f.citas(),
                f.valor()));
        Acumulador trabajadores = new Acumulador();
        consultas.porTrabajador(inicio, fin, sedeId).forEach(f -> trabajadores.sumar(f.groomerId(), f.groomer(),
                f.estado(), f.citas(), f.valor()));
        return new Reporte(desde, hasta, sedeId, Totales.de(conteos, valores), porEstado, sedes.grupos(),
                trabajadores.grupos());
    }

    /** Junta las filas (grupo, estado) en un {@link Grupo} por id, ordenado por nombre. */
    private static final class Acumulador {

        private record Datos(String nombre, Map<EstadoCita, Long> conteos, Map<EstadoCita, BigDecimal> valores) {
        }

        private final Map<Long, Datos> porId = new LinkedHashMap<>();

        void sumar(Long id, String nombre, EstadoCita estado, long citas, BigDecimal valor) {
            Datos d = porId.computeIfAbsent(id, k -> new Datos(nombre, new EnumMap<>(EstadoCita.class),
                    new EnumMap<>(EstadoCita.class)));
            d.conteos().put(estado, citas);
            d.valores().put(estado, valor == null ? BigDecimal.ZERO : valor);
        }

        List<Grupo> grupos() {
            return porId.entrySet().stream()
                    .map(e -> new Grupo(e.getKey(), e.getValue().nombre(),
                            Totales.de(e.getValue().conteos(), e.getValue().valores())))
                    .sorted(Comparator.comparing(Grupo::nombre, String.CASE_INSENSITIVE_ORDER))
                    .toList();
        }
    }
}
