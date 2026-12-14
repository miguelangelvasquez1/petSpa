package co.petspa.clientes.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

/** Constancia de que alguien del personal marcó o quitó una alerta interna, con fecha y autor (HU-18). */
@Entity
public class CambioAlerta extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long mascotaId;
    private Long clienteId;
    @Enumerated(EnumType.STRING)
    private Alerta alerta;
    private boolean activa;
    private Long autorId;

    protected CambioAlerta() {
    }

    public static CambioAlerta deMascota(Long mascotaId, Alerta alerta, boolean activa, Long autorId) {
        CambioAlerta c = new CambioAlerta(alerta, activa, autorId);
        c.mascotaId = mascotaId;
        return c;
    }

    public static CambioAlerta deCliente(Long clienteId, boolean activa, Long autorId) {
        CambioAlerta c = new CambioAlerta(Alerta.PROPIETARIO_COMPLICADO, activa, autorId);
        c.clienteId = clienteId;
        return c;
    }

    private CambioAlerta(Alerta alerta, boolean activa, Long autorId) {
        this.alerta = alerta;
        this.activa = activa;
        this.autorId = autorId;
    }

    public Long getId() {
        return id;
    }

    public Long getMascotaId() {
        return mascotaId;
    }

    public Long getClienteId() {
        return clienteId;
    }

    public Alerta getAlerta() {
        return alerta;
    }

    public boolean isActiva() {
        return activa;
    }

    public Long getAutorId() {
        return autorId;
    }
}
