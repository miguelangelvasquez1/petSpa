package co.petspa.reportes.web;

import co.petspa.reportes.servicio.ReporteCsv;
import co.petspa.reportes.servicio.ReporteServicio;
import co.petspa.reportes.servicio.ReporteServicio.Reporte;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** HU-11: reporte de citas e ingresos por periodo. Solo ADMIN (ver SeguridadConfig). */
@RestController
class ReporteControlador {

    private final ReporteServicio reportes;

    ReporteControlador(ReporteServicio reportes) {
        this.reportes = reportes;
    }

    @GetMapping(path = "/api/v1/reportes/citas", produces = MediaType.APPLICATION_JSON_VALUE)
    Reporte citas(@RequestParam LocalDate desde, @RequestParam LocalDate hasta,
            @RequestParam(required = false) Long sedeId) {
        return reportes.citas(desde, hasta, sedeId);
    }

    /** {@code formato=csv}: descarga el mismo reporte en CSV. */
    @GetMapping(path = "/api/v1/reportes/citas", params = "formato=csv")
    ResponseEntity<byte[]> citasCsv(@RequestParam LocalDate desde, @RequestParam LocalDate hasta,
            @RequestParam(required = false) Long sedeId) {
        String csv = ReporteCsv.de(reportes.citas(desde, hasta, sedeId));
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("reporte-citas-%s-a-%s.csv".formatted(desde, hasta)).build().toString())
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
