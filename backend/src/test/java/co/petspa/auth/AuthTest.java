package co.petspa.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.PruebaIntegracion;
import com.jayway.jsonpath.JsonPath;
import jakarta.mail.Message;
import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

@DisplayName("HU-1: registrarme e iniciar sesión")
class AuthTest extends PruebaIntegracion {

    private static final String REGISTRO = "/api/v1/auth/registro";
    private static final String LOGIN = "/api/v1/auth/login";

    @Test
    @DisplayName("CP-4: sin aceptar la política responde 400 y no crea la cuenta")
    void registroSinPolitica() throws Exception {
        String email = emailNuevo();
        enviar(post(REGISTRO), null, cuerpoRegistro(email, telefonoNuevo(), false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"))
                .andExpect(jsonPath("$.errores[*].campo").value(hasItem("aceptaPolitica")));
        assertThat(cuantos(email)).isZero();
    }

    @Test
    @DisplayName("CP-4: al aceptar la política crea la cuenta, guarda la autorización y deja la sesión abierta")
    void registroExitoso() throws Exception {
        Cuenta cuenta = registrarCliente();

        Map<String, Object> cliente = bd.queryForMap("""
                select c.autoriza_datos_en, c.version_politica, u.rol, u.password_hash from cliente c
                join usuario u on u.id = c.usuario_id where u.email = ?""", cuenta.email());
        assertThat(cliente.get("autoriza_datos_en")).isNotNull();
        assertThat(cliente.get("version_politica")).isEqualTo("0.2");
        assertThat(cliente.get("rol")).isEqualTo("CLIENTE");
        assertThat((String) cliente.get("password_hash")).startsWith("$2").doesNotContain(PASSWORD);

        enviar(get("/api/v1/auth/yo"), cuenta.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(cuenta.email()))
                .andExpect(jsonPath("$.rol").value("CLIENTE"))
                .andExpect(jsonPath("$.nombre").value("Laura Gómez"));
    }

    @Test
    @DisplayName("El correo repetido responde 409, sin distinguir mayúsculas")
    void correoRepetido() throws Exception {
        Cuenta cuenta = registrarCliente();
        enviar(post(REGISTRO), null, cuerpoRegistro(cuenta.email().toUpperCase(), telefonoNuevo(), true))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("CORREO_YA_REGISTRADO"));
    }

    @Test
    @DisplayName("El celular repetido responde 409 y no deja un usuario a medias")
    void telefonoRepetido() throws Exception {
        Cuenta cuenta = registrarCliente();
        String email = emailNuevo();
        enviar(post(REGISTRO), null, cuerpoRegistro(email, cuenta.telefono(), true))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("TELEFONO_YA_REGISTRADO"));
        assertThat(cuantos(email)).isZero();
    }

    @Test
    @DisplayName("No se puede elegir el rol al registrarse")
    void registroIgnoraRol() throws Exception {
        String email = emailNuevo();
        String cuerpo = cuerpoRegistro(email, telefonoNuevo(), true).replaceFirst("\\{", "{\"rol\": \"ADMIN\", ");
        enviar(post(REGISTRO), null, cuerpo);
        assertThat(bd.queryForList("select rol from usuario where email = ?", String.class, email))
                .doesNotContain("ADMIN");
    }

    @Test
    @DisplayName("Una contraseña de más de 72 bytes responde 400, no 500")
    void passwordMuyLarga() throws Exception {
        String cuerpo = cuerpoRegistro(emailNuevo(), telefonoNuevo(), true).replace(PASSWORD, "ñ".repeat(40));
        enviar(post(REGISTRO), null, cuerpo).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Login: la contraseña errada, el correo inexistente y la cuenta inactiva responden igual")
    void credencialesInvalidas() throws Exception {
        Cuenta cuenta = registrarCliente();
        Cuenta inactiva = registrarCliente();
        bd.update("update usuario set activo = false where email = ?", inactiva.email());
        for (String[] caso : new String[][] {{cuenta.email(), "otra-clave"}, {emailNuevo(), PASSWORD},
                {inactiva.email(), PASSWORD}}) {
            enviar(post(LOGIN), null, "{\"email\": \"%s\", \"password\": \"%s\"}".formatted((Object[]) caso))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.codigo").value("CREDENCIALES_INVALIDAS"));
        }
        enviar(get("/api/v1/auth/yo"), inactiva.token()).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Recuperar la contraseña: el enlace del correo sirve una sola vez")
    void recuperarPassword() throws Exception {
        Cuenta cuenta = registrarCliente();
        String token = pedirToken(cuenta.email());

        String cuerpo = "{\"token\": \"%s\", \"nuevaPassword\": \"clave-nueva-1\"}".formatted(token);
        enviar(post("/api/v1/auth/restablecer"), null, cuerpo).andExpect(status().isNoContent());
        iniciarSesion(cuenta.email(), "clave-nueva-1");
        enviar(post("/api/v1/auth/restablecer"), null, cuerpo)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("TOKEN_INVALIDO"));
    }

    @Test
    @DisplayName("Recuperar la contraseña: el enlace vence a los 30 minutos")
    void tokenVencido() throws Exception {
        Cuenta cuenta = registrarCliente();
        String token = pedirToken(cuenta.email());
        bd.update("""
                update token_recuperacion set expira_en = expira_en - interval '30 minutes'
                where usuario_id = (select id from usuario where email = ?)""", cuenta.email());
        enviar(post("/api/v1/auth/restablecer"), null,
                "{\"token\": \"%s\", \"nuevaPassword\": \"clave-nueva-1\"}".formatted(token))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Recuperar con un correo desconocido responde 204 y no envía nada")
    void recuperarCorreoDesconocido() throws Exception {
        enviar(post("/api/v1/auth/recuperar"), null, "{\"email\": \"%s\"}".formatted(emailNuevo()))
                .andExpect(status().isNoContent());
        verify(correo, after(300).never()).send(any(MimeMessage.class));
    }

    @Test
    @DisplayName("Pedir otro enlace de inmediato no manda otro correo; pasado el enfriamiento sí")
    void enfriamientoEntreCorreos() throws Exception {
        Cuenta cuenta = registrarCliente();
        pedirToken(cuenta.email());
        enviar(post("/api/v1/auth/recuperar"), null, "{\"email\": \"%s\"}".formatted(cuenta.email()))
                .andExpect(status().isNoContent());
        verify(correo, after(500).times(1)).send(any(MimeMessage.class));

        bd.update("""
                update token_recuperacion set creado_en = creado_en - interval '2 minutes'
                where usuario_id = (select id from usuario where email = ?)""", cuenta.email());
        enviar(post("/api/v1/auth/recuperar"), null, "{\"email\": \"%s\"}".formatted(cuenta.email()))
                .andExpect(status().isNoContent());
        verify(correo, timeout(5000).times(2)).send(any(MimeMessage.class));
    }

    @Test
    @DisplayName("Cambiar la contraseña cierra las sesiones que estaban abiertas")
    void cambiarPasswordCierraSesiones() throws Exception {
        Cuenta cuenta = registrarCliente();
        enviar(post("/api/v1/auth/restablecer"), null, "{\"token\": \"%s\", \"nuevaPassword\": \"clave-nueva-1\"}"
                .formatted(pedirToken(cuenta.email()))).andExpect(status().isNoContent());
        enviar(get("/api/v1/mascotas"), cuenta.token()).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("NO_AUTENTICADO"));
        enviar(get("/api/v1/mascotas"), iniciarSesion(cuenta.email(), "clave-nueva-1")).andExpect(status().isOk());
    }

    @Test
    @DisplayName("Cerrar sesión anula ese token en el servidor y no toca la sesión de otro dispositivo")
    void cerrarSesion() throws Exception {
        Cuenta cuenta = registrarCliente();
        String otroDispositivo = iniciarSesion(cuenta.email(), PASSWORD);
        bd.update("insert into sesion_cerrada (jti, expira_en) values (gen_random_uuid(), now() - interval '1 day')");

        enviar(post("/api/v1/auth/cerrar-sesion"), cuenta.token()).andExpect(status().isNoContent());

        enviar(get("/api/v1/auth/yo"), cuenta.token()).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("NO_AUTENTICADO"));
        enviar(get("/api/v1/auth/yo"), otroDispositivo).andExpect(status().isOk());
        assertThat(bd.queryForObject("select count(*) from sesion_cerrada where expira_en < now()", Integer.class)).isZero();
        enviar(post("/api/v1/auth/cerrar-sesion"), null).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("La sesión dura 30 días para el cliente y 12 horas para el personal")
    void duracionDeLaSesion() throws Exception {
        assertThat(duracion(registrarCliente().token())).isEqualTo(Duration.ofDays(30));
        assertThat(duracion(tokenGroomer())).isEqualTo(Duration.ofHours(12));
        assertThat(duracion(tokenAdmin())).isEqualTo(Duration.ofHours(12));
    }

    @Test
    @DisplayName("Un token deja de servir si la cuenta se desactiva o cambia de rol")
    void tokenDeCuentaCambiada() throws Exception {
        Cuenta inactiva = registrarCliente();
        bd.update("update usuario set activo = false where email = ?", inactiva.email());
        enviar(get("/api/v1/mascotas"), inactiva.token()).andExpect(status().isUnauthorized());

        Cuenta otroRol = registrarCliente();
        bd.update("update usuario set rol = 'GROOMER' where email = ?", otroRol.email());
        enviar(get("/api/v1/mascotas"), otroRol.token()).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Las contraseñas muy comunes o repetitivas responden 400")
    void passwordFacil() throws Exception {
        for (String facil : new String[] {"12345678", "Password123", "aaaaaaaaaa", "Contraseña123"}) {
            String email = emailNuevo();
            enviar(post(REGISTRO), null, cuerpoRegistro(email, telefonoNuevo(), true).replace(PASSWORD, facil))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.codigo").value("VALIDACION"));
            assertThat(cuantos(email)).isZero();
        }
    }

    @Test
    @DisplayName("Tras muchas contraseñas erradas la cuenta se frena, exista o no, y recuperar la contraseña la libera")
    void limitePorCuenta() throws Exception {
        Cuenta cuenta = registrarCliente();
        for (String email : new String[] {cuenta.email(), emailNuevo()}) {
            String cuerpo = "{\"email\": \"%s\", \"password\": \"errada-99\"}".formatted(email);
            for (int i = 0; i < FALLOS_POR_CUENTA; i++) {
                enviar(post(LOGIN), null, cuerpo).andExpect(status().isUnauthorized());
            }
            enviar(post(LOGIN), null, cuerpo).andExpect(status().isTooManyRequests())
                    .andExpect(jsonPath("$.codigo").value("DEMASIADOS_INTENTOS"));
        }
        enviar(post("/api/v1/auth/restablecer"), null, "{\"token\": \"%s\", \"nuevaPassword\": \"clave-nueva-1\"}"
                .formatted(pedirToken(cuenta.email()))).andExpect(status().isNoContent());
        iniciarSesion(cuenta.email(), "clave-nueva-1");
    }

    @Test
    @DisplayName("Las respuestas de la API llevan las cabeceras de seguridad")
    void cabeceras() throws Exception {
        enviar(get("/api/v1/servicios"), null).andExpect(status().isOk())
                .andExpect(header().string("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    private static Duration duracion(String token) {
        String datos = new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]), StandardCharsets.UTF_8);
        return Duration.ofSeconds(JsonPath.<Number>read(datos, "$.exp").longValue()
                - JsonPath.<Number>read(datos, "$.iat").longValue());
    }

    private String pedirToken(String email) throws Exception {
        enviar(post("/api/v1/auth/recuperar"), null, "{\"email\": \"%s\"}".formatted(email))
                .andExpect(status().isNoContent());
        ArgumentCaptor<MimeMessage> mensaje = ArgumentCaptor.forClass(MimeMessage.class);
        verify(correo, timeout(5000)).send(mensaje.capture());
        assertThat(mensaje.getValue().getRecipients(Message.RecipientType.TO)[0].toString()).isEqualTo(email);
        return textoPlano(mensaje.getValue()).split("token=")[1].split("\\s")[0];
    }

    private int cuantos(String email) {
        return bd.queryForObject("select count(*) from usuario where email = ?", Integer.class, email);
    }
}
