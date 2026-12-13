package co.petspa.compartido.errores;

import java.net.URI;
import java.util.Locale;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;

/** Construye los ProblemDetail (RFC 9457) de PetSpa, siempre con {@code codigo}. */
final class Problemas {

    private Problemas() {
    }

    static ProblemDetail crear(CodigoError codigo, String detalle) {
        return crear(codigo, codigo.estado(), detalle);
    }

    static ProblemDetail crear(CodigoError codigo, HttpStatusCode estado, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(estado, detalle);
        problema.setType(URI.create("https://petspa.co/errores/"
                + codigo.name().toLowerCase(Locale.ROOT).replace('_', '-')));
        problema.setTitle(codigo.titulo());
        problema.setProperty("codigo", codigo.name());
        return problema;
    }
}
