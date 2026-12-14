package co.petspa;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;

/** Base de las pruebas de integración: aplicación completa contra PostgreSQL real y JWT emitidos por la API. */
@SpringBootTest(properties = {"petspa.limite-intentos.por-minuto=10000", "petspa.cron.token=" + PruebaIntegracion.TOKEN_CRON,
        "petspa.whatsapp.app-secret=" + PruebaIntegracion.APP_SECRET, "petspa.whatsapp.verify-token=verificar-pruebas"})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public abstract class PruebaIntegracion {

    protected static final String PASSWORD = "clave-de-prueba";
    public static final String TOKEN_CRON = "token-cron-pruebas";
    public static final String APP_SECRET = "secreto-app-pruebas";

    @Autowired
    protected MockMvc mvc;
    @Autowired
    protected JdbcTemplate bd;
    @Autowired
    private PasswordEncoder codificador;
    @MockitoBean
    protected JavaMailSender correo;

    public record Cuenta(String email, String telefono, String token) {
    }

    protected static String emailNuevo() {
        return "prueba" + ThreadLocalRandom.current().nextLong(Long.MAX_VALUE) + "@example.com";
    }

    protected static String telefonoNuevo() {
        return "+573" + String.format("%09d", ThreadLocalRandom.current().nextInt(1_000_000_000));
    }

    protected static String cuerpoRegistro(String email, String telefono, boolean aceptaPolitica) {
        return """
                {"nombre": "Laura Gómez", "telefono": "%s", "email": "%s", "password": "%s",
                 "aceptaPolitica": %s, "aceptaWhatsapp": true}""".formatted(telefono, email, PASSWORD, aceptaPolitica);
    }

    protected Cuenta registrarCliente() throws Exception {
        String email = emailNuevo();
        String telefono = telefonoNuevo();
        String respuesta = enviar(post("/api/v1/auth/registro"), null, cuerpoRegistro(email, telefono, true))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Cuenta(email, telefono, JsonPath.read(respuesta, "$.token"));
    }

    protected String tokenAdmin() throws Exception {
        return iniciarSesion("admin@petspa.local", "admin-local-2027");
    }

    protected String tokenGroomer() throws Exception {
        String email = emailNuevo();
        bd.update("insert into usuario (email, password_hash, rol) values (?, ?, 'GROOMER')", email,
                codificador.encode(PASSWORD));
        return iniciarSesion(email, PASSWORD);
    }

    protected String iniciarSesion(String email, String password) throws Exception {
        String respuesta = enviar(post("/api/v1/auth/login"), null,
                "{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, password))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(respuesta, "$.token");
    }

    protected ResultActions enviar(AbstractMockHttpServletRequestBuilder<?> peticion, String token, String json)
            throws Exception {
        if (token != null) {
            peticion.header("Authorization", "Bearer " + token);
        }
        if (json != null) {
            peticion.contentType(MediaType.APPLICATION_JSON).content(json);
        }
        return mvc.perform(peticion);
    }

    protected ResultActions enviar(AbstractMockHttpServletRequestBuilder<?> peticion, String token) throws Exception {
        return enviar(peticion, token, null);
    }

    protected long crearYDevolverId(String ruta, String token, String json) throws Exception {
        String respuesta = enviar(post(ruta), token, json).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(respuesta, "$.id")).longValue();
    }
}
