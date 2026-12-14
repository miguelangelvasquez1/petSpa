package co.petspa.configuracion.servicio;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.configuracion.dominio.ClaveParametro;
import co.petspa.configuracion.dominio.Parametro;
import co.petspa.configuracion.dominio.TipoParametro;
import co.petspa.configuracion.repositorio.ParametroRepositorio;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lectura tipada y edición de los parámetros del negocio (HU-15, REQ-25). No hay valores por defecto: si falta uno
 * que se necesita, se responde 422 PARAMETRO_PENDIENTE.
 */
@Service
public class Parametros {

    private static final int MAXIMO_ENTERO = 100_000;

    private final ParametroRepositorio repositorio;
    private final ApplicationEventPublisher eventos;

    Parametros(ParametroRepositorio repositorio, ApplicationEventPublisher eventos) {
        this.repositorio = repositorio;
        this.eventos = eventos;
    }

    @Transactional(readOnly = true)
    public Optional<Integer> entero(ClaveParametro clave) {
        return valor(clave).map(Integer::valueOf);
    }

    @Transactional(readOnly = true)
    public Optional<Boolean> booleano(ClaveParametro clave) {
        return valor(clave).map(Boolean::valueOf);
    }

    /** El valor, o 422 PARAMETRO_PENDIENTE con un mensaje que dice qué falta definir. */
    @Transactional(readOnly = true)
    public int enteroRequerido(ClaveParametro clave) {
        return entero(clave).orElseThrow(() -> pendiente(clave));
    }

    public static ErrorNegocio pendiente(ClaveParametro clave) {
        return new ErrorNegocio(CodigoError.PARAMETRO_PENDIENTE,
                "El negocio aún no define «" + clave.etiqueta() + "». Escríbenos por WhatsApp.");
    }

    @Transactional(readOnly = true)
    public List<Parametro> listar() {
        return repositorio.findAllByOrderByClave();
    }

    /** Cambia varios parámetros a la vez. Un valor vacío o nulo deja el parámetro pendiente. */
    @Transactional
    public List<Parametro> actualizar(Map<String, String> valores) {
        Set<ClaveParametro> cambiadas = EnumSet.noneOf(ClaveParametro.class);
        valores.forEach((clave, valor) -> {
            Parametro parametro = repositorio.findById(clave).filter(Parametro::isEditable)
                    .orElseThrow(() -> new ErrorNegocio(CodigoError.VALIDACION, "El parámetro " + clave
                            + " no existe o no se puede editar."));
            String normalizado = normalizar(parametro, valor);
            if (!Objects.equals(normalizado, parametro.getValor())) {
                parametro.cambiarValor(normalizado);
                conocida(clave).ifPresent(cambiadas::add);
            }
        });
        repositorio.flush();
        if (!cambiadas.isEmpty()) {
            eventos.publishEvent(new ParametrosCambiados(Set.copyOf(cambiadas)));
        }
        return listar();
    }

    private Optional<String> valor(ClaveParametro clave) {
        return repositorio.findById(clave.name()).map(Parametro::getValor).filter(v -> !v.isBlank());
    }

    private static Optional<ClaveParametro> conocida(String clave) {
        try {
            return Optional.of(ClaveParametro.valueOf(clave));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    private static String normalizar(Parametro parametro, String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        String v = valor.strip();
        if (parametro.getTipo() == TipoParametro.ENTERO) {
            int minimo = ClaveParametro.DIAS_VISIBLES.name().equals(parametro.getClave()) ? 1 : 0;
            try {
                int n = Integer.parseInt(v);
                if (n >= minimo && n <= MAXIMO_ENTERO) {
                    return Integer.toString(n);
                }
            } catch (NumberFormatException e) {
                // cae al error de abajo
            }
            throw new ErrorNegocio(CodigoError.VALIDACION, "«" + parametro.getDescripcion()
                    + "» debe ser un número entero entre " + minimo + " y " + MAXIMO_ENTERO + ".");
        }
        if (parametro.getTipo() == TipoParametro.BOOLEANO) {
            if (v.equalsIgnoreCase("true") || v.equalsIgnoreCase("false")) {
                return v.toLowerCase();
            }
            throw new ErrorNegocio(CodigoError.VALIDACION, "«" + parametro.getDescripcion() + "» debe ser sí o no.");
        }
        if (v.length() > 200) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "Máximo 200 caracteres.");
        }
        return v;
    }
}
