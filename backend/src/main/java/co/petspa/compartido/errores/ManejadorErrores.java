package co.petspa.compartido.errores;

import java.util.List;
import java.util.Map;
import org.hibernate.exception.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Traduce las excepciones a Problem Details (RFC 9457) con {@code codigo} estable y sin detalles internos. */
@RestControllerAdvice
class ManejadorErrores extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ManejadorErrores.class);

    private static final Map<String, CodigoError> POR_RESTRICCION = Map.of(
            "uk_usuario_email", CodigoError.CORREO_YA_REGISTRADO,
            "uk_cliente_telefono", CodigoError.TELEFONO_YA_REGISTRADO,
            "uk_servicio_nombre", CodigoError.SERVICIO_DUPLICADO,
            "uk_sede_nombre", CodigoError.SEDE_DUPLICADA);

    record ErrorCampo(String campo, String mensaje) {
    }

    @ExceptionHandler(ErrorNegocio.class)
    ProblemDetail negocio(ErrorNegocio e) {
        return Problemas.crear(e.codigo(), e.getMessage());
    }

    /** Última defensa ante dos peticiones simultáneas con el mismo dato único. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail integridad(DataIntegrityViolationException e) {
        String restriccion = e.getCause() instanceof ConstraintViolationException c ? c.getConstraintName() : null;
        CodigoError codigo = restriccion == null ? CodigoError.CONFLICTO
                : POR_RESTRICCION.getOrDefault(restriccion, CodigoError.CONFLICTO);
        if (codigo == CodigoError.CONFLICTO) {
            log.error("Violación de integridad no prevista: {}", restriccion);
        }
        return Problemas.crear(codigo, codigo.titulo() + ".");
    }

    /** Dos personas cambiaron el mismo registro a la vez (columna {@code version}). */
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ProblemDetail concurrencia(ObjectOptimisticLockingFailureException e) {
        return Problemas.crear(CodigoError.CONFLICTO, "Alguien más cambió este registro. Actualiza e intenta de nuevo.");
    }

    /** Los errores de seguridad los responde la cadena de filtros (401 o 403), no este manejador. */
    @ExceptionHandler({AccessDeniedException.class, AuthenticationException.class})
    void seguridad(RuntimeException e) {
        throw e;
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail inesperado(Exception e) {
        log.error("Error inesperado", e);
        return Problemas.crear(CodigoError.ERROR_INTERNO, "Intenta de nuevo en unos minutos.");
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException e,
            HttpHeaders cabeceras, HttpStatusCode estado, WebRequest peticion) {
        List<ErrorCampo> errores = e.getBindingResult().getFieldErrors().stream()
                .map(f -> new ErrorCampo(f.getField(), f.getDefaultMessage()))
                .toList();
        ProblemDetail problema = Problemas.crear(CodigoError.VALIDACION, "Revisa los campos marcados.");
        problema.setProperty("errores", errores);
        return super.handleExceptionInternal(e, problema, cabeceras, estado, peticion);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException e,
            HttpHeaders cabeceras, HttpStatusCode estado, WebRequest peticion) {
        ProblemDetail problema = Problemas.crear(CodigoError.VALIDACION, "El cuerpo de la petición no es válido.");
        return super.handleExceptionInternal(e, problema, cabeceras, estado, peticion);
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(MaxUploadSizeExceededException e,
            HttpHeaders cabeceras, HttpStatusCode estado, WebRequest peticion) {
        CodigoError codigo = CodigoError.ARCHIVO_MUY_GRANDE;
        ProblemDetail problema = Problemas.crear(codigo, "Elige una imagen de máximo 5 MB.");
        return super.handleExceptionInternal(e, problema, cabeceras, codigo.estado(), peticion);
    }

    /** Resto de errores de Spring MVC (ruta inexistente, método no permitido, parámetro mal escrito…). */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception e, Object cuerpo, HttpHeaders cabeceras,
            HttpStatusCode estado, WebRequest peticion) {
        CodigoError codigo = switch (estado.value()) {
            case 400 -> CodigoError.VALIDACION;
            case 404 -> CodigoError.NO_ENCONTRADO;
            default -> estado.is5xxServerError() ? CodigoError.ERROR_INTERNO : CodigoError.PETICION_INVALIDA;
        };
        if (estado.is5xxServerError()) {
            log.error("Error del framework", e);
        }
        ProblemDetail problema = Problemas.crear(codigo, estado, "No pudimos procesar la petición.");
        return super.handleExceptionInternal(e, problema, cabeceras, estado, peticion);
    }
}
