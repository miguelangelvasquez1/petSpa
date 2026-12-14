package co.petspa.configuracion.servicio;

import co.petspa.configuracion.dominio.ClaveParametro;
import java.util.Set;

/** Se publica dentro de la transacción en que el administrador cambia parámetros. */
public record ParametrosCambiados(Set<ClaveParametro> claves) {
}
