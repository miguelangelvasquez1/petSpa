package co.petspa.reportes.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("HU-11: campos del CSV")
class ReporteCsvTest {

    @Test
    @DisplayName("Escapa comas y comillas, y neutraliza fórmulas (inyección CSV)")
    void campos() {
        assertThat(ReporteCsv.campo("Sede Centro")).isEqualTo("Sede Centro");
        assertThat(ReporteCsv.campo("Calle 1, local 2")).isEqualTo("\"Calle 1, local 2\"");
        assertThat(ReporteCsv.campo("Ana \"la rápida\"")).isEqualTo("\"Ana \"\"la rápida\"\"\"");
        assertThat(ReporteCsv.campo("=HYPERLINK(\"x\")")).isEqualTo("\"'=HYPERLINK(\"\"x\"\")\"");
        assertThat(ReporteCsv.campo(null)).isEmpty();
    }
}
