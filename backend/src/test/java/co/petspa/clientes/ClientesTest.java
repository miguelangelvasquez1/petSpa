package co.petspa.clientes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.PruebaIntegracion;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("REQ-1: clientes")
class ClientesTest extends PruebaIntegracion {

    private static final String RUTA = "/api/v1/clientes";

    @Test
    @DisplayName("El cliente ve y edita su perfil sin recibir ni borrar la alerta interna")
    void miPerfil() throws Exception {
        Cuenta cuenta = registrarCliente();
        bd.update("update cliente set propietario_complicado = true where telefono = ?", cuenta.telefono());
        enviar(get(RUTA + "/yo"), cuenta.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.telefono").value(cuenta.telefono()))
                .andExpect(jsonPath("$.propietarioComplicado").doesNotExist());
        enviar(put(RUTA + "/yo"), cuenta.token(), cuerpo("Laura G.", cuenta.telefono(), false))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Laura G."))
                .andExpect(jsonPath("$.propietarioComplicado").doesNotExist());
        assertThat(bd.queryForObject("select propietario_complicado from cliente where telefono = ?", Boolean.class,
                cuenta.telefono())).isTrue();
    }

    @Test
    @DisplayName("El personal registra un cliente sin cuenta, lo busca por nombre o teléfono y lo edita")
    void gestionDelPersonal() throws Exception {
        String token = tokenGroomer();
        String nombre = "Pedro " + UUID.randomUUID();
        String telefono = telefonoNuevo();
        long id = crearYDevolverId(RUTA, token, cuerpo(nombre, telefono, true));

        String local = telefono.substring(3);
        String conEspacios = local.substring(0, 3) + " " + local.substring(3, 6) + " " + local.substring(6);
        for (String q : new String[] {nombre.toUpperCase(), conEspacios, telefono}) {
            enviar(get(RUTA).param("q", q), token).andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", hasSize(1)))
                    .andExpect(jsonPath("$.totalElements").value(1))
                    .andExpect(jsonPath("$.content[0].id").value(id))
                    .andExpect(jsonPath("$.content[0].tieneCuenta").value(false))
                    .andExpect(jsonPath("$.content[0].propietarioComplicado").value(true));
        }
        enviar(put(RUTA + "/" + id), token, cuerpo(nombre, telefono, false)).andExpect(status().isOk())
                .andExpect(jsonPath("$.propietarioComplicado").value(false));
        crearYDevolverId("/api/v1/mascotas", token, """
                {"clienteId": %d, "nombre": "Luna", "raza": "Beagle", "tamano": "MEDIANO"}""".formatted(id));
        enviar(get("/api/v1/mascotas?clienteId=" + id), token).andExpect(jsonPath("$", hasSize(1)));
        enviar(get("/api/v1/mascotas"), token).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Los comodines de la búsqueda se tratan como texto")
    void busquedaEscapaComodines() throws Exception {
        registrarCliente();
        enviar(get(RUTA).param("q", "%"), tokenGroomer()).andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    @DisplayName("No se repiten teléfonos ni se aceptan con otro formato")
    void telefonos() throws Exception {
        String token = tokenGroomer();
        Cuenta existente = registrarCliente();
        enviar(post(RUTA), token, cuerpo("Otro", existente.telefono(), false)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("TELEFONO_YA_REGISTRADO"));
        enviar(post(RUTA), token, cuerpo("Otro", "3001234567", false)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores[0].campo").value("telefono"));
    }

    @Test
    @DisplayName("Un cliente inexistente responde 404 y un id que no es número, 400")
    void inexistente() throws Exception {
        String token = tokenGroomer();
        enviar(get(RUTA + "/999999999"), token).andExpect(status().isNotFound());
        enviar(get(RUTA + "/abc"), token).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
    }

    private static String cuerpo(String nombre, String telefono, boolean complicado) {
        return """
                {"nombre": "%s", "telefono": "%s", "direccion": "Cra. 14 # 10-20", "aceptaWhatsapp": true,
                 "propietarioComplicado": %s}""".formatted(nombre, telefono, complicado);
    }
}
