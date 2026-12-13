package co.petspa.compartido.web;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** Formato de paginación del contrato de la API. */
public record Pagina<T>(List<T> content, int page, int size, long totalElements) {

    public static <E, T> Pagina<T> de(Page<E> pagina, Function<E, T> aDto) {
        return new Pagina<>(pagina.map(aDto).getContent(), pagina.getNumber(), pagina.getSize(),
                pagina.getTotalElements());
    }
}
