package co.petspa.reportes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.EscenarioCitas;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("HU-11: reporte de citas e ingresos por periodo")
class ReportesTest extends EscenarioCitas {

    @Test
    @DisplayName("Escenario 1: totales por estado, por sede y por trabajador, con ingresos estimados y exportación CSV")
    void reporte() throws Exception {
        long entregada = reservarId(cliente.token(), a("08:00"));
        for (String estado : new String[] {"RECIBIDA", "EN_ATENCION", "LISTA_PARA_RECOGER", "ENTREGADA"}) {
            enviar(post("/api/v1/citas/" + entregada + "/transiciones"), tokenTrabajador,
                    "{\"estado\": \"%s\"}".formatted(estado)).andExpect(status().isOk());
        }
        long cancelada = reservarId(cliente.token(), a("09:00"));
        enviar(post("/api/v1/citas/" + cancelada + "/cancelar"), tokenTrabajador).andExpect(status().isOk());
        reservarId(cliente.token(), a("10:00"));

        String ruta = "/api/v1/reportes/citas?desde=%s&hasta=%s&sedeId=%d".formatted(DIA, DIA, sede);
        enviar(get(ruta), admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.totales.citas").value(3))
                .andExpect(jsonPath("$.totales.atendidas").value(1))
                .andExpect(jsonPath("$.totales.canceladas").value(1))
                .andExpect(jsonPath("$.totales.enCurso").value(1))
                .andExpect(jsonPath("$.totales.ingresosEstimados").value(1000.0))
                .andExpect(jsonPath("$.totales.ingresosPorRealizar").value(1000.0))
                .andExpect(jsonPath("$.porEstado", hasSize(7)))
                .andExpect(jsonPath("$.porEstado[?(@.estado == 'CANCELADA')].citas").value(org.hamcrest.Matchers.contains(1)))
                .andExpect(jsonPath("$.porSede", hasSize(1)))
                .andExpect(jsonPath("$.porTrabajador", hasSize(1)))
                .andExpect(jsonPath("$.porTrabajador[0].nombre").value("Ana"))
                .andExpect(jsonPath("$.porTrabajador[0].totales.atendidas").value(1));

        byte[] csv = enviar(get(ruta + "&formato=csv"), admin).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.containsString("reporte-citas-%s-a-%s.csv".formatted(DIA, DIA))))
                .andReturn().getResponse().getContentAsByteArray();
        String texto = new String(csv, StandardCharsets.UTF_8);
        assertThat(texto).startsWith("﻿seccion,nombre,citas,");
        assertThat(texto).contains("Total,%s a %s,3,1,1,1,0,1000.00,1000.00".formatted(DIA, DIA));
        assertThat(texto).contains("Trabajador,Ana,1,1,0,0,0,1000.00,0.00");
    }

    @Test
    @DisplayName("El periodo se valida y el reporte es solo para el administrador")
    void validacionYAcceso() throws Exception {
        enviar(get("/api/v1/reportes/citas?desde=2027-02-01&hasta=2027-01-01"), admin).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
        enviar(get("/api/v1/reportes/citas?desde=2026-01-01&hasta=2027-06-01"), admin).andExpect(status().isBadRequest());
        enviar(get("/api/v1/reportes/citas?desde=2027-01-01&hasta=2027-01-31"), tokenTrabajador)
                .andExpect(status().isForbidden());
        enviar(get("/api/v1/reportes/citas?desde=2027-01-01&hasta=2027-01-31"), cliente.token())
                .andExpect(status().isForbidden());
    }
}
