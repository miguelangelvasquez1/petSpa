package co.petspa.compartido.archivos;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** Bucket privado de Supabase Storage, por su API REST y con la clave de servicio. */
class AlmacenamientoSupabase implements AlmacenamientoArchivos {

    private final RestClient http;
    private final String bucket;

    AlmacenamientoSupabase(String url, String clave, String bucket) {
        JdkClientHttpRequestFactory conexion = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        conexion.setReadTimeout(Duration.ofSeconds(20));
        this.bucket = bucket;
        this.http = RestClient.builder()
                .requestFactory(conexion)
                .baseUrl(url + "/storage/v1")
                .defaultHeader("apikey", clave)
                .defaultHeader("Authorization", "Bearer " + clave)
                .build();
    }

    @Override
    public void guardar(String ruta, Imagen imagen) {
        http.post().uri("/object/" + bucket + "/" + ruta)
                .contentType(MediaType.parseMediaType(imagen.tipo().mime()))
                .body(imagen.contenido())
                .retrieve().toBodilessEntity();
    }

    @Override
    public byte[] leer(String ruta) {
        return http.get().uri("/object/authenticated/" + bucket + "/" + ruta).retrieve().body(byte[].class);
    }

    @Override
    public void eliminar(String ruta) {
        http.delete().uri("/object/" + bucket + "/" + ruta).retrieve().toBodilessEntity();
    }

    record EstadoBucket(@JsonProperty("public") boolean publico) {
    }

    /** Un bucket público entrega las fotos a cualquiera que tenga la URL, sin pasar por el control de acceso de la API. */
    boolean esPublico() {
        EstadoBucket estado = http.get().uri("/bucket/" + bucket).retrieve().body(EstadoBucket.class);
        return estado != null && estado.publico();
    }
}
