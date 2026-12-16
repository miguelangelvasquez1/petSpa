package co.petspa.notificaciones;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.EscenarioCitas;
import co.petspa.notificaciones.servicio.CanalMensajeria;
import jakarta.mail.Message;
import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.ResultActions;

/** Con el canal LOG: los WhatsApp no salen de la aplicación. */
@DisplayName("HU-9, HU-12 y HU-15: avisos por WhatsApp, outbox, plantillas y parámetros")
class NotificacionesTest extends EscenarioCitas {

    @MockitoSpyBean
    private CanalMensajeria canal;

    @Test
    @DisplayName("HU-9 escenarios 1 y 2: al reservar se programan la confirmación y un único recordatorio")
    void confirmacionYRecordatorio() throws Exception {
        parametro("ANTICIPACION_RECORDATORIO_H", 24);
        parametro("TOLERANCIA_LLEGADA_MIN", 10);
        long id = reservarId(cliente.token(), a("08:00"));

        avisos(id).andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[?(@.tipo == 'CONFIRMACION')].canal").value("WHATSAPP"));
        OffsetDateTime recordatorio = bd.queryForObject(
                "select programada_para from notificacion where cita_id = ? and tipo = 'RECORDATORIO'",
                OffsetDateTime.class, id);
        assertThat(recordatorio.toInstant()).isEqualTo(OffsetDateTime.parse(a("08:00")).minusHours(24).toInstant());

        ejecutarCron();
        assertThat(estado(id, "CONFIRMACION")).isEqualTo("ENVIADA");
        assertThat(texto(id, "CONFIRMACION")).contains("Max").contains("8:00").contains("10 minutos");
        assertThat(estado(id, "RECORDATORIO")).isEqualTo("PROGRAMADA");
    }

    @Test
    @DisplayName("HU-9 escenario 3: reprogramar cancela el recordatorio anterior y envía una nueva confirmación; cancelar no deja pendientes")
    void reprogramarYCancelar() throws Exception {
        parametro("ANTICIPACION_RECORDATORIO_H", 24);
        parametro("ANTICIPACION_CANCELAR_H", 1);
        long id = reservarId(cliente.token(), a("08:00"));
        enviar(post("/api/v1/citas/" + id + "/reprogramar"), cliente.token(), "{\"inicio\": \"%s\"}".formatted(a("10:00")))
                .andExpect(status().isOk());

        assertThat(contar(id, "RECORDATORIO", "CANCELADA")).isEqualTo(1);
        assertThat(contar(id, "RECORDATORIO", "PROGRAMADA")).isEqualTo(1);
        assertThat(contar(id, "CONFIRMACION", "PROGRAMADA")).isEqualTo(1);
        assertThat(contar(id, "CONFIRMACION", "CANCELADA")).isEqualTo(1);

        enviar(post("/api/v1/citas/" + id + "/cancelar"), cliente.token()).andExpect(status().isOk());
        assertThat(contar(id, null, "PROGRAMADA")).isZero();
    }

    @Test
    @DisplayName("HU-15 escenario 3: al definir la anticipación del recordatorio se programan los de las citas ya agendadas")
    void recordatorioAlDefinirParametro() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        assertThat(contar(id, "RECORDATORIO", null)).isZero();
        parametro("ANTICIPACION_RECORDATORIO_H", 24);
        assertThat(contar(id, "RECORDATORIO", "PROGRAMADA")).isEqualTo(1);
        parametro("ANTICIPACION_RECORDATORIO_H", 48);
        assertThat(contar(id, "RECORDATORIO", "PROGRAMADA")).isEqualTo(1);
        assertThat(contar(id, "RECORDATORIO", "CANCELADA")).isEqualTo(1);
    }

    @Test
    @DisplayName("HU-12 escenarios 2, 3 y 4: aviso de lista con plazo, segundo aviso programado y cancelado al entregar")
    void mascotaLista() throws Exception {
        parametro("PLAZO_RECOGIDA_MIN", 30);
        long id = reservarId(tokenTrabajador, a("08:00"));
        for (String estado : List.of("RECIBIDA", "EN_ATENCION", "LISTA_PARA_RECOGER")) {
            transicion(id, estado);
        }
        OffsetDateTime lista = bd.queryForObject("select hora_lista from cita where id = ?", OffsetDateTime.class, id);
        OffsetDateTime segundo = bd.queryForObject("select programada_para from notificacion where cita_id = ? "
                + "and tipo = 'SEGUNDO_AVISO'", OffsetDateTime.class, id);
        assertThat(segundo.toInstant()).isEqualTo(lista.plusMinutes(30).toInstant());

        ejecutarCron();
        assertThat(estado(id, "MASCOTA_LISTA")).isEqualTo("ENVIADA");
        assertThat(texto(id, "MASCOTA_LISTA")).contains("recógela puntualmente");

        transicion(id, "ENTREGADA");
        assertThat(estado(id, "SEGUNDO_AVISO")).isEqualTo("CANCELADA");
    }

    @Test
    @DisplayName("HU-12 escenario 5: sin parámetro el aviso falla, la agenda lo muestra y se reintenta al definirlo")
    void avisoFallidoEnLaAgenda() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        ejecutarCron();
        assertThat(estado(id, "CONFIRMACION")).isEqualTo("FALLIDA");
        long aviso = bd.queryForObject("select id from notificacion where cita_id = ? and tipo = 'CONFIRMACION'",
                Long.class, id);

        enviar(get("/api/v1/agenda?fecha=" + DIA + "&sedeId=" + sede), tokenTrabajador)
                .andExpect(jsonPath("$.citas[0].avisosFallidos[0].tipo").value("CONFIRMACION"))
                .andExpect(jsonPath("$.citas[0].avisosFallidos[0].error",
                        startsWith("Falta definir «Tolerancia de llegada»")));
        enviar(get("/api/v1/notificaciones/" + aviso + "/enlace-manual"), tokenTrabajador)
                .andExpect(status().isUnprocessableContent());

        parametro("TOLERANCIA_LLEGADA_MIN", 10);
        enviar(get("/api/v1/notificaciones/" + aviso + "/enlace-manual"), tokenTrabajador).andExpect(status().isOk())
                .andExpect(jsonPath("$.enlace", startsWith("https://wa.me/" + cliente.telefono().substring(1) + "?text=")));
        enviar(post("/api/v1/notificaciones/" + aviso + "/reintentar"), tokenTrabajador).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("PROGRAMADA"));
        ejecutarCron();
        assertThat(estado(id, "CONFIRMACION")).isEqualTo("ENVIADA");
    }

    @Test
    @DisplayName("HU-9 escenario 4: si WhatsApp rechaza el envío, se registra el error y se envía por correo")
    void respaldoPorCorreo() throws Exception {
        parametro("TOLERANCIA_LLEGADA_MIN", 10);
        doThrow(new CanalMensajeria.EnvioFallido("Meta respondió 400: número inválido", false)).when(canal)
                .enviar(any());
        long id = reservarId(cliente.token(), a("08:00"));
        ejecutarCron();

        assertThat(bd.queryForObject("select error from notificacion where cita_id = ? and canal = 'WHATSAPP'",
                String.class, id)).contains("número inválido");
        assertThat(bd.queryForObject("select estado from notificacion where cita_id = ? and canal = 'EMAIL'",
                String.class, id)).isEqualTo("ENVIADA");
        ArgumentCaptor<MimeMessage> mensaje = ArgumentCaptor.forClass(MimeMessage.class);
        verify(correo).send(mensaje.capture());
        assertThat(mensaje.getValue().getRecipients(Message.RecipientType.TO)[0].toString()).isEqualTo(cliente.email());
        assertThat(textoPlano(mensaje.getValue())).contains("Max");
    }

    @Test
    @DisplayName("Una falla pasajera se reintenta: queda programada con un intento")
    void fallaPasajera() throws Exception {
        parametro("TOLERANCIA_LLEGADA_MIN", 10);
        doThrow(new CanalMensajeria.EnvioFallido("Meta respondió 503", true)).when(canal).enviar(any());
        long id = reservarId(cliente.token(), a("08:00"));
        ejecutarCron();
        Map<String, Object> fila = bd.queryForMap("select estado, intentos, programada_para > now() as despues "
                + "from notificacion where cita_id = ? and tipo = 'CONFIRMACION'", id);
        assertThat(fila).containsEntry("estado", "PROGRAMADA").containsEntry("despues", true);
        assertThat(((Number) fila.get("intentos")).intValue()).isEqualTo(1);
    }

    @Test
    @DisplayName("El cron exige X-Cron-Token")
    void cronProtegido() throws Exception {
        mvc.perform(post("/api/v1/internal/tareas/ejecutar")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/internal/tareas/ejecutar").header("X-Cron-Token", "otro"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Webhook de Meta: verificación, firma y estado de entrega")
    void webhook() throws Exception {
        parametro("TOLERANCIA_LLEGADA_MIN", 10);
        mvc.perform(get("/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verificar-pruebas&hub.challenge=123"))
                .andExpect(status().isOk()).andExpect(content().string("123"));
        mvc.perform(get("/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=123"))
                .andExpect(status().isForbidden());

        long id = reservarId(cliente.token(), a("08:00"));
        ejecutarCron();
        String msgId = bd.queryForObject("select proveedor_msg_id from notificacion where cita_id = ?", String.class, id);
        String cuerpo = """
                {"object": "whatsapp_business_account", "entry": [{"changes": [{"value": {"statuses": [
                 {"id": "%s", "status": "delivered", "timestamp": "1"}]}}]}]}""".formatted(msgId);

        mvc.perform(post("/api/v1/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content(cuerpo)
                .header("X-Hub-Signature-256", "sha256=00")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content(cuerpo)
                .header("X-Hub-Signature-256", firmar(cuerpo))).andExpect(status().isOk());
        assertThat(estado(id, "CONFIRMACION")).isEqualTo("ENTREGADA");
    }

    @Test
    @DisplayName("HU-15 escenario 2: plantillas con variables permitidas; editar el texto la devuelve a borrador")
    void plantillas() throws Exception {
        enviar(get("/api/v1/plantillas"), admin).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[?(@.tipo == 'SEGUNDO_AVISO')].variables[0].nombre").value("MASCOTA"));
        enviar(get("/api/v1/plantillas"), tokenTrabajador).andExpect(status().isForbidden());

        String original = bd.queryForObject("select texto from plantilla_mensaje where tipo = 'SEGUNDO_AVISO'",
                String.class);
        try {
            plantilla("{{1}} te espera, tu código es {{3}}", "VIGENTE").andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail", startsWith("Usa las variables en orden")));
            plantilla("{{1}} te espera en {{2}}.", "VIGENTE").andExpect(status().isOk())
                    .andExpect(jsonPath("$.estadoMeta").value("BORRADOR"));
            plantilla("{{1}} te espera en {{2}}.", "VIGENTE").andExpect(status().isOk())
                    .andExpect(jsonPath("$.estadoMeta").value("VIGENTE"));
        } finally {
            bd.update("update plantilla_mensaje set texto = ?, estado_meta = 'BORRADOR' where tipo = 'SEGUNDO_AVISO'",
                    original);
        }
    }

    @Test
    @DisplayName("HU-15 escenarios 1 y 3: estado del canal, parámetros pendientes y condiciones para el cliente")
    void parametrosYCanal() throws Exception {
        enviar(get("/api/v1/notificaciones/canal"), admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.canal").value("LOG")).andExpect(jsonPath("$.conexion").value("CONECTADO"));
        enviar(get("/api/v1/parametros"), tokenTrabajador).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.clave == 'PLAZO_RECOGIDA_MIN')].pendiente").value(true));
        enviar(put("/api/v1/parametros"), tokenTrabajador, "{\"valores\": {\"PLAZO_RECOGIDA_MIN\": \"30\"}}")
                .andExpect(status().isForbidden());
        enviar(put("/api/v1/parametros"), admin, "{\"valores\": {\"PLAZO_RECOGIDA_MIN\": \"media hora\"}}")
                .andExpect(status().isBadRequest());
        enviar(put("/api/v1/parametros"), admin, "{\"valores\": {\"ZONA_HORARIA\": \"UTC\"}}")
                .andExpect(status().isBadRequest());
        enviar(get("/api/v1/condiciones"), cliente.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.plazoRecogidaMin").isEmpty());
        parametro("PLAZO_RECOGIDA_MIN", 30);
        enviar(get("/api/v1/condiciones"), cliente.token()).andExpect(jsonPath("$.plazoRecogidaMin").value(30));
        // Pública: la consulta la página de términos y condiciones sin sesión.
        enviar(get("/api/v1/condiciones"), null).andExpect(status().isOk()).andExpect(jsonPath("$.plazoRecogidaMin").value(30));
    }

    /** La cola es compartida con otras pruebas: se ejecuta hasta que no quede nada vencido. */
    private void ejecutarCron() throws Exception {
        for (int i = 0; i < 20; i++) {
            String r = mvc.perform(post("/api/v1/internal/tareas/ejecutar").header("X-Cron-Token", TOKEN_CRON))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            Map<String, Integer> resumen = com.jayway.jsonpath.JsonPath.read(r, "$");
            if (resumen.values().stream().mapToInt(Integer::intValue).sum() == 0) {
                return;
            }
        }
    }

    private ResultActions avisos(long citaId) throws Exception {
        return enviar(get("/api/v1/citas/" + citaId + "/notificaciones"), tokenTrabajador).andExpect(status().isOk());
    }

    private void transicion(long id, String estado) throws Exception {
        enviar(post("/api/v1/citas/" + id + "/transiciones"), tokenTrabajador, "{\"estado\": \"%s\"}".formatted(estado))
                .andExpect(status().isOk());
    }

    private ResultActions plantilla(String texto, String estado) throws Exception {
        return enviar(put("/api/v1/plantillas/SEGUNDO_AVISO"), admin, """
                {"nombreMeta": "petspa_segundo_aviso", "idioma": "es", "texto": "%s", "estadoMeta": "%s"}"""
                .formatted(texto, estado));
    }

    private String estado(long citaId, String tipo) {
        return bd.queryForObject("select estado from notificacion where cita_id = ? and tipo = ? and canal <> 'EMAIL' "
                + "order by id desc limit 1", String.class, citaId, tipo);
    }

    private String texto(long citaId, String tipo) {
        return bd.queryForObject("select texto from notificacion where cita_id = ? and tipo = ? order by id desc limit 1",
                String.class, citaId, tipo);
    }

    private int contar(long citaId, String tipo, String estado) {
        return bd.queryForObject("select count(*) from notificacion where cita_id = ? and (cast(? as varchar) is null or tipo = ?) "
                + "and (cast(? as varchar) is null or estado = ?)", Integer.class, citaId, tipo, tipo, estado, estado);
    }

    private static String firmar(String cuerpo) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(APP_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return "sha256=" + HexFormat.of().formatHex(mac.doFinal(cuerpo.getBytes(StandardCharsets.UTF_8)));
    }
}
