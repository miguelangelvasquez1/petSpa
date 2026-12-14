package co.petspa.reportes.servicio;

import co.petspa.reportes.servicio.ReporteServicio.Grupo;
import co.petspa.reportes.servicio.ReporteServicio.Reporte;
import co.petspa.reportes.servicio.ReporteServicio.Totales;
import java.math.BigDecimal;

/**
 * HU-11: el reporte en CSV (RFC 4180, UTF-8 con BOM para que Excel respete las tildes). Una sola tabla con la sección
 * en la primera columna, para filtrarla o pasarla a una tabla dinámica.
 */
public final class ReporteCsv {

    private static final String ENCABEZADO = "seccion,nombre,citas,atendidas,en_curso,canceladas,no_asistio,"
            + "ingresos_estimados_cop,ingresos_por_realizar_cop";

    private ReporteCsv() {
    }

    public static String de(Reporte r) {
        StringBuilder csv = new StringBuilder("﻿").append(ENCABEZADO).append("\r\n");
        fila(csv, "Total", r.desde() + " a " + r.hasta(), r.totales());
        r.porSede().forEach(g -> fila(csv, "Sede", g));
        r.porTrabajador().forEach(g -> fila(csv, "Trabajador", g));
        r.porEstado().forEach(e -> csv.append("Estado,").append(campo(e.estado().name())).append(',')
                .append(e.citas()).append(",,,,,").append(dinero(e.valor())).append(",\r\n"));
        return csv.toString();
    }

    private static void fila(StringBuilder csv, String seccion, Grupo g) {
        fila(csv, seccion, g.nombre(), g.totales());
    }

    private static void fila(StringBuilder csv, String seccion, String nombre, Totales t) {
        csv.append(seccion).append(',').append(campo(nombre)).append(',').append(t.citas()).append(',')
                .append(t.atendidas()).append(',').append(t.enCurso()).append(',').append(t.canceladas()).append(',')
                .append(t.noAsistio()).append(',').append(dinero(t.ingresosEstimados())).append(',')
                .append(dinero(t.ingresosPorRealizar())).append("\r\n");
    }

    private static String dinero(BigDecimal valor) {
        return valor.setScale(2).toPlainString();
    }

    /**
     * Entre comillas si lleva separadores o comillas. Un texto que empieza por = + - @ se antepone con ' para que la
     * hoja de cálculo no lo ejecute como fórmula (inyección CSV).
     */
    static String campo(String texto) {
        String limpio = texto == null ? "" : texto;
        if (!limpio.isEmpty() && "=+-@\t\r".indexOf(limpio.charAt(0)) >= 0) {
            limpio = "'" + limpio;
        }
        if (limpio.contains(",") || limpio.contains("\"") || limpio.contains("\n") || limpio.contains("\r")) {
            return "\"" + limpio.replace("\"", "\"\"") + "\"";
        }
        return limpio;
    }
}
