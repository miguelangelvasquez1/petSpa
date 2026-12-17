package co.petspa;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.util.Properties;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.BeforeEach;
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
@SpringBootTest(properties = {"petspa.limite-intentos.por-minuto=10000", "petspa.limite-intentos.por-hora=10000",
        "petspa.limite-intentos.fallos-por-cuenta-hora=" + PruebaIntegracion.FALLOS_POR_CUENTA,
        "petspa.cron.token=" + PruebaIntegracion.TOKEN_CRON,
        "petspa.whatsapp.app-secret=" + PruebaIntegracion.APP_SECRET, "petspa.whatsapp.verify-token=verificar-pruebas"})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public abstract class PruebaIntegracion {

    protected static final int FALLOS_POR_CUENTA = 8;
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

    /** El mock de JavaMailSender debe entregar un mensaje real para que EnvioCorreo lo arme. */
    @BeforeEach
    protected void prepararCorreo() {
        when(correo.createMimeMessage()).thenAnswer(i -> new MimeMessage(Session.getInstance(new Properties())));
    }

    /** Versión en texto plano de un correo capturado (el HTML va en otra parte de la misma alternativa). */
    protected static String textoPlano(MimeMessage mensaje) throws Exception {
        mensaje.saveChanges();
        return textoPlano((Part) mensaje);
    }

    private static String textoPlano(Part parte) throws Exception {
        if (parte.isMimeType("text/plain")) {
            return (String) parte.getContent();
        }
        if (parte.isMimeType("multipart/*")) {
            Multipart partes = (Multipart) parte.getContent();
            for (int i = 0; i < partes.getCount(); i++) {
                String texto = textoPlano(partes.getBodyPart(i));
                if (!texto.isEmpty()) {
                    return texto;
                }
            }
        }
        return "";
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
