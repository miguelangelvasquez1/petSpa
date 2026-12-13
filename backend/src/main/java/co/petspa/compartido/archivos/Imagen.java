package co.petspa.compartido.archivos;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;

/**
 * Imagen subida por un usuario. El tipo se deduce del contenido y no del nombre ni de la cabecera que envía
 * el navegador, porque ambos se pueden falsificar.
 */
public record Imagen(byte[] contenido, Tipo tipo) {

    public enum Tipo {
        JPG("image/jpeg"), PNG("image/png"), WEBP("image/webp");

        private final String mime;

        Tipo(String mime) {
            this.mime = mime;
        }

        public String mime() {
            return mime;
        }

        public String extension() {
            return name().toLowerCase(Locale.ROOT);
        }
    }

    private static final byte[] FIRMA_JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] FIRMA_PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
    private static final byte[] RIFF = "RIFF".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] WEBP = "WEBP".getBytes(StandardCharsets.US_ASCII);

    public static Imagen de(byte[] contenido) {
        if (contiene(contenido, 0, FIRMA_JPG)) {
            return new Imagen(contenido, Tipo.JPG);
        }
        if (contiene(contenido, 0, FIRMA_PNG)) {
            return new Imagen(contenido, Tipo.PNG);
        }
        if (contiene(contenido, 0, RIFF) && contiene(contenido, 8, WEBP)) {
            return new Imagen(contenido, Tipo.WEBP);
        }
        throw new ErrorNegocio(CodigoError.VALIDACION, "El archivo debe ser una imagen JPG, PNG o WebP.");
    }

    private static boolean contiene(byte[] datos, int desde, byte[] firma) {
        return datos.length >= desde + firma.length
                && Arrays.equals(datos, desde, desde + firma.length, firma, 0, firma.length);
    }
}
