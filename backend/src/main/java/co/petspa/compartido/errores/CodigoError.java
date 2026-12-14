package co.petspa.compartido.errores;

import org.springframework.http.HttpStatus;

/** Códigos de error estables del contrato de la API; el frontend decide con ellos, no con los textos. */
public enum CodigoError {
    VALIDACION(HttpStatus.BAD_REQUEST, "Hay datos por corregir"),
    TOKEN_INVALIDO(HttpStatus.BAD_REQUEST, "El enlace no es válido"),
    PETICION_INVALIDA(HttpStatus.BAD_REQUEST, "La petición no es válida"),
    NO_AUTENTICADO(HttpStatus.UNAUTHORIZED, "Debes iniciar sesión"),
    CREDENCIALES_INVALIDAS(HttpStatus.UNAUTHORIZED, "Correo o contraseña incorrectos"),
    SIN_PERMISO(HttpStatus.FORBIDDEN, "No tienes permiso para esta acción"),
    NO_ENCONTRADO(HttpStatus.NOT_FOUND, "No encontramos lo que buscas"),
    CORREO_YA_REGISTRADO(HttpStatus.CONFLICT, "El correo ya está registrado"),
    TELEFONO_YA_REGISTRADO(HttpStatus.CONFLICT, "El celular ya está registrado"),
    SERVICIO_DUPLICADO(HttpStatus.CONFLICT, "Ya existe un servicio con ese nombre"),
    SEDE_DUPLICADA(HttpStatus.CONFLICT, "Ya existe una sede con ese nombre"),
    SEDE_NO_ATIENDE(HttpStatus.CONFLICT, "La sede no atiende ese día"),
    CONFLICTO(HttpStatus.CONFLICT, "Los datos chocan con un registro existente"),
    FRANJA_NO_DISPONIBLE(HttpStatus.CONFLICT, "La franja ya no está disponible"),
    TRANSICION_INVALIDA(HttpStatus.CONFLICT, "La cita no admite ese cambio de estado"),
    FUERA_DE_PLAZO_CANCELACION(HttpStatus.UNPROCESSABLE_CONTENT, "Ya no es posible cambiar la cita en línea"),
    MASCOTA_NO_ADMITIDA(HttpStatus.UNPROCESSABLE_CONTENT, "No es posible agendar en línea para esta mascota"),
    CARNET_VENCIDO(HttpStatus.UNPROCESSABLE_CONTENT, "El carnet de la mascota está vencido"),
    PARAMETRO_PENDIENTE(HttpStatus.UNPROCESSABLE_CONTENT, "Falta un dato por definir"),
    ARCHIVO_MUY_GRANDE(HttpStatus.CONTENT_TOO_LARGE, "La imagen es muy pesada"),
    DEMASIADOS_INTENTOS(HttpStatus.TOO_MANY_REQUESTS, "Demasiados intentos"),
    ERROR_INTERNO(HttpStatus.INTERNAL_SERVER_ERROR, "Algo salió mal");

    private final HttpStatus estado;
    private final String titulo;

    CodigoError(HttpStatus estado, String titulo) {
        this.estado = estado;
        this.titulo = titulo;
    }

    public HttpStatus estado() {
        return estado;
    }

    public String titulo() {
        return titulo;
    }
}
