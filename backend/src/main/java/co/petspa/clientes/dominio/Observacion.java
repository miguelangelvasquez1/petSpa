package co.petspa.clientes.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

/** Observación del personal sobre la mascota, opcionalmente ligada a una cita (HU-18). Nunca la ve el CLIENTE. */
@Entity
public class Observacion extends EntidadAuditable {

    public static final int MAXIMO = 1000;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long mascotaId;
    private Long citaId;
    private Long autorId;
    private String texto;

    protected Observacion() {
    }

    public Observacion(Long mascotaId, Long citaId, Long autorId, String texto) {
        this.mascotaId = mascotaId;
        this.citaId = citaId;
        this.autorId = autorId;
        this.texto = texto.strip();
    }

    public Long getId() {
        return id;
    }

    public Long getMascotaId() {
        return mascotaId;
    }

    public Long getCitaId() {
        return citaId;
    }

    public Long getAutorId() {
        return autorId;
    }

    public String getTexto() {
        return texto;
    }
}
