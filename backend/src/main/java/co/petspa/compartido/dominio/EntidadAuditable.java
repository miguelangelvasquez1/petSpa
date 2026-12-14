package co.petspa.compartido.dominio;

import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import java.time.OffsetDateTime;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/** Columnas de auditoría comunes a todas las tablas. */
@MappedSuperclass
public abstract class EntidadAuditable {

    @CreationTimestamp
    @Column(name = "creado_en", nullable = false, updatable = false)
    private OffsetDateTime creadoEn;

    @UpdateTimestamp
    @Column(name = "actualizado_en", nullable = false)
    private OffsetDateTime actualizadoEn;

    public OffsetDateTime getCreadoEn() {
        return creadoEn;
    }
}
