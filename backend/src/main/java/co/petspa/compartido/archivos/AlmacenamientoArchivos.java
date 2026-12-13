package co.petspa.compartido.archivos;

/** Archivos privados (fotos y carnets). Solo se entregan a través de la API, con control de acceso. */
public interface AlmacenamientoArchivos {

    void guardar(String ruta, Imagen imagen);

    byte[] leer(String ruta);

    void eliminar(String ruta);
}
