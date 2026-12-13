package co.petspa.servicios;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.PruebaIntegracion;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Las duraciones y precios de estas pruebas son ficticios. */
@DisplayName("HU-3: gestionar el catálogo de servicios")
class ServiciosTest extends PruebaIntegracion {

    private static final String RUTA = "/api/v1/servicios";
    private static final String PEQUENO = "{\"tamano\": \"PEQUENO\", \"duracionMin\": 11, \"valor\": 1000}";
    private static final String MEDIANO = "{\"tamano\": \"MEDIANO\", \"duracionMin\": 22, \"valor\": 2000.5}";
    private static final String GRANDE = "{\"tamano\": \"GRANDE\", \"duracionMin\": 33, \"valor\": 3000}";

    private final String nombre = "Servicio " + UUID.randomUUID();

    @Test
    @DisplayName("El servicio creado con sus tres tarifas aparece en el catálogo público")
    void crear() throws Exception {
        long id = crearYDevolverId(RUTA, tokenAdmin(), cuerpo(nombre, PEQUENO, MEDIANO, GRANDE));
        String servicio = "$[?(@.id == " + id + ")]";
        enviar(get(RUTA), null).andExpect(status().isOk())
                .andExpect(jsonPath(servicio + ".tarifas[?(@.tamano == 'MEDIANO')].duracionMin").value(22))
                .andExpect(jsonPath(servicio + ".tarifas[?(@.tamano == 'MEDIANO')].valor").value(2000.50))
                .andExpect(jsonPath(servicio + ".tarifas[?(@.tamano == 'GRANDE')].duracionMin").value(33));
    }

    @Test
    @DisplayName("Una tarifa sin definir queda pendiente (nula) y se puede completar o quitar después")
    void tarifaPendiente() throws Exception {
        String token = tokenAdmin();
        long id = crearYDevolverId(RUTA, token, cuerpo(nombre, PEQUENO, GRANDE));
        enviar(put(RUTA + "/" + id), token, cuerpo(nombre, PEQUENO, GRANDE)).andExpect(status().isOk())
                .andExpect(jsonPath("$.tarifas", hasSize(3)))
                .andExpect(jsonPath("$.tarifas[1].tamano").value("MEDIANO"))
                .andExpect(jsonPath("$.tarifas[1].duracionMin").isEmpty())
                .andExpect(jsonPath("$.tarifas[1].valor").isEmpty());
        enviar(put(RUTA + "/" + id), token, cuerpo(nombre, PEQUENO.replace("11", "44"), MEDIANO))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tarifas[0].duracionMin").value(44))
                .andExpect(jsonPath("$.tarifas[1].duracionMin").value(22))
                .andExpect(jsonPath("$.tarifas[2].duracionMin").isEmpty());
    }

    @Test
    @DisplayName("Al desactivarlo deja de verse en el catálogo, pero el administrador lo conserva")
    void desactivar() throws Exception {
        String token = tokenAdmin();
        long id = crearYDevolverId(RUTA, token, cuerpo(nombre, PEQUENO));
        enviar(patch(RUTA + "/" + id + "/estado"), token, "{\"activo\": false}").andExpect(status().isOk())
                .andExpect(jsonPath("$.activo").value(false));
        enviar(get(RUTA), null).andExpect(jsonPath("$[*].nombre", not(hasItem(nombre))));
        enviar(get(RUTA + "?incluirInactivos=true"), token).andExpect(jsonPath("$[*].nombre", hasItem(nombre)));
        enviar(patch(RUTA + "/" + id + "/estado"), token, "{\"activo\": true}").andExpect(status().isOk());
        enviar(get(RUTA), null).andExpect(jsonPath("$[*].nombre", hasItem(nombre)));
    }

    @Test
    @DisplayName("Rechaza nombres repetidos, duraciones en cero y tamaños repetidos")
    void validaciones() throws Exception {
        String token = tokenAdmin();
        crearYDevolverId(RUTA, token, cuerpo(nombre, PEQUENO));
        enviar(post(RUTA), token, cuerpo(nombre.toUpperCase(), PEQUENO)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("SERVICIO_DUPLICADO"));
        enviar(post(RUTA), token, cuerpo("Otro " + nombre, PEQUENO.replace("11", "0")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores[0].campo").value("tarifas[0].duracionMin"));
        enviar(post(RUTA), token, cuerpo("Otro " + nombre, PEQUENO, PEQUENO)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
    }

    @Test
    @DisplayName("Un cuerpo JSON de más de 64 KB se rechaza")
    void cuerpoMuyGrande() throws Exception {
        enviar(post(RUTA), tokenAdmin(), cuerpo("x".repeat(70_000), PEQUENO)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("El cuerpo de la petición no es válido."));
    }

    private static String cuerpo(String nombre, String... tarifas) {
        return "{\"nombre\": \"%s\", \"descripcion\": \"De prueba\", \"tarifas\": [%s]}"
                .formatted(nombre, String.join(",", tarifas));
    }
}
