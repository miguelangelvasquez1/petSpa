package co.petspa.notificaciones.servicio;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.configuracion.dominio.ClaveParametro;
import co.petspa.configuracion.servicio.Parametros;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.PlantillaMensaje;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.dominio.Variable;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Arma el texto y los parámetros ({{1}}, {{2}}…) de un aviso a partir de la plantilla y la cita. */
@Component
public class Redaccion {

    private static final Pattern VARIABLE = Pattern.compile("\\{\\{(\\d+)}}");
    private static final Locale ES_CO = Locale.forLanguageTag("es-CO");
    private static final DateTimeFormatter FECHA = DateTimeFormatter.ofPattern("EEEE d 'de' MMMM", ES_CO);
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("h:mm a", ES_CO);

    private final Parametros parametros;
    private final CitaRepositorio citas;
    private final ZoneId zona;

    Redaccion(Parametros parametros, CitaRepositorio citas, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.parametros = parametros;
        this.citas = citas;
        this.zona = zona;
    }

    public record Redactado(String texto, List<String> parametros) {
    }

    /**
     * Valida que el texto use solo las variables del tipo y en orden desde {{1}}, como exige Meta. Devuelve los
     * números usados.
     */
    public static List<Integer> validar(TipoPlantilla tipo, String texto) {
        TreeSet<Integer> usados = new TreeSet<>();
        Matcher m = VARIABLE.matcher(texto);
        while (m.find()) {
            usados.add(Integer.parseInt(m.group(1)));
        }
        int maximo = tipo.variables().size();
        boolean consecutivos = usados.isEmpty() || usados.first() == 1 && usados.last() == usados.size();
        if (!consecutivos || !usados.isEmpty() && usados.last() > maximo) {
            String permitidas = IntStream.rangeClosed(1, maximo)
                    .mapToObj(i -> "{{" + i + "}} " + tipo.variables().get(i - 1).descripcion().toLowerCase(ES_CO))
                    .collect(Collectors.joining(", "));
            throw new ErrorNegocio(CodigoError.VALIDACION, "Usa las variables en orden desde {{1}} y sin saltos. "
                    + "Permitidas: " + permitidas + ".");
        }
        return new ArrayList<>(usados);
    }

    /**
     * 422 PARAMETRO_PENDIENTE si el texto usa un parámetro del negocio que aún no está definido. {@code cita} es la
     * del destinatario; en los avisos de HU-14 la hora liberada sale de la cita de origen.
     */
    public Redactado redactar(Notificacion aviso, Cita cita) {
        PlantillaMensaje plantilla = aviso.getPlantilla();
        List<Integer> usados = validar(plantilla.getTipo(), plantilla.getTexto());
        List<String> valores = new ArrayList<>();
        for (int n : usados) {
            valores.add(valor(plantilla.getTipo().variables().get(n - 1), cita, aviso));
        }
        StringBuilder texto = new StringBuilder();
        Matcher m = VARIABLE.matcher(plantilla.getTexto());
        while (m.find()) {
            m.appendReplacement(texto, Matcher.quoteReplacement(valores.get(Integer.parseInt(m.group(1)) - 1)));
        }
        m.appendTail(texto);
        return new Redactado(texto.toString(), valores);
    }

    private String valor(Variable variable, Cita c, Notificacion aviso) {
        return switch (variable) {
            case MASCOTA -> c.getMascota().getNombre();
            case SERVICIO -> c.getServicios().stream().map(s -> s.getServicio().getNombre())
                    .collect(Collectors.joining(", "));
            case SEDE -> c.getSede().getNombre() + " (" + c.getSede().getDireccion() + ")";
            case FECHA -> FECHA.format(c.getInicio().atZoneSameInstant(zona));
            case HORA -> HORA.format(c.getInicio().atZoneSameInstant(zona));
            case HORA_RECOGIDA -> HORA.format(c.getHoraEstimadaRecogida().atZoneSameInstant(zona));
            case TOLERANCIA_MIN -> requerido(ClaveParametro.TOLERANCIA_LLEGADA_MIN);
            case PLAZO_RECOGIDA_MIN -> requerido(ClaveParametro.PLAZO_RECOGIDA_MIN);
            case CODIGO -> c.getCodigo();
            case HORA_LIBERADA -> HORA.format(horaLiberada(aviso).atZoneSameInstant(zona));
            case RETRASO_MIN -> Optional.ofNullable(aviso.getRetrasoMin()).map(String::valueOf)
                    .orElseThrow(() -> new ErrorNegocio(CodigoError.VALIDACION, "Al aviso le faltan los minutos de retraso."));
        };
    }

    /**
     * HU-14: la franja que liberó la cita de origen; si ya había empezado cuando se avisó (no asistió), desde ese
     * momento.
     */
    private OffsetDateTime horaLiberada(Notificacion aviso) {
        OffsetDateTime inicio = Optional.ofNullable(aviso.getCitaOrigenId()).flatMap(citas::findById)
                .map(Cita::getInicio)
                .orElseThrow(() -> new ErrorNegocio(CodigoError.VALIDACION, "Al aviso le falta la cita que liberó la franja."));
        OffsetDateTime avisado = aviso.getCreadoEn();
        return avisado != null && avisado.isAfter(inicio) ? avisado : inicio;
    }

    private String requerido(ClaveParametro clave) {
        return parametros.entero(clave).map(String::valueOf).orElseThrow(() -> new ErrorNegocio(
                CodigoError.PARAMETRO_PENDIENTE, "Falta definir «" + clave.etiqueta() + "» en Configuración."));
    }
}
