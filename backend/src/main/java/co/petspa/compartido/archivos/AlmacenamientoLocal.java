package co.petspa.compartido.archivos;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Disco local, para desarrollo y pruebas. En Render el disco es efímero: allí debe configurarse Supabase. */
class AlmacenamientoLocal implements AlmacenamientoArchivos {

    private final Path raiz;

    AlmacenamientoLocal(Path raiz) {
        this.raiz = raiz;
    }

    @Override
    public void guardar(String ruta, Imagen imagen) {
        try {
            Path destino = raiz.resolve(ruta);
            Files.createDirectories(destino.getParent());
            Files.write(destino, imagen.contenido());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public byte[] leer(String ruta) {
        try {
            return Files.readAllBytes(raiz.resolve(ruta));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public void eliminar(String ruta) {
        try {
            Files.deleteIfExists(raiz.resolve(ruta));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
