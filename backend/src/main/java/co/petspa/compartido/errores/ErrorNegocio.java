package co.petspa.compartido.errores;

/** Regla del negocio incumplida. Se traduce a un ProblemDetail con el código indicado. */
public class ErrorNegocio extends RuntimeException {

    private final CodigoError codigo;

    public ErrorNegocio(CodigoError codigo, String detalle) {
        super(detalle);
        this.codigo = codigo;
    }

    public static ErrorNegocio noEncontrado(String recurso) {
        return new ErrorNegocio(CodigoError.NO_ENCONTRADO, "No encontramos " + recurso + ".");
    }

    public CodigoError codigo() {
        return codigo;
    }
}
