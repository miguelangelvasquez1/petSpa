package co.petspa.auth.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.OffsetDateTime;

/** Token de un solo uso para restablecer la contraseña. Solo se guarda su hash. */
@Entity
public class TokenRecuperacion extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long usuarioId;
    private String tokenHash;
    private OffsetDateTime expiraEn;
    private OffsetDateTime usadoEn;

    protected TokenRecuperacion() {
    }

    public TokenRecuperacion(Long usuarioId, String tokenHash, OffsetDateTime expiraEn) {
        this.usuarioId = usuarioId;
        this.tokenHash = tokenHash;
        this.expiraEn = expiraEn;
    }

    public Long getUsuarioId() {
        return usuarioId;
    }
}
