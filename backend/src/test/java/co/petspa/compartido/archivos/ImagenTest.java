package co.petspa.compartido.archivos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import co.petspa.compartido.errores.ErrorNegocio;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class ImagenTest {

    @Test
    void reconoceElTipoPorElContenido() {
        assertThat(Imagen.de(new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0}).tipo()).isEqualTo(Imagen.Tipo.JPG);
        assertThat(Imagen.de(new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'}).tipo())
                .isEqualTo(Imagen.Tipo.PNG);
        assertThat(Imagen.de("RIFF1234WEBP".getBytes(StandardCharsets.US_ASCII)).tipo()).isEqualTo(Imagen.Tipo.WEBP);
    }

    @Test
    void rechazaOtrosArchivos() {
        for (String contenido : new String[] {"", "<svg onload=alert(1)>", "%PDF-1.7", "RIFF1234WAVE"}) {
            assertThatThrownBy(() -> Imagen.de(contenido.getBytes(StandardCharsets.US_ASCII)))
                    .isInstanceOf(ErrorNegocio.class);
        }
    }
}
