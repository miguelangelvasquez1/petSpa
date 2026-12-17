package co.petspa.auth.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import co.petspa.compartido.seguridad.Rol;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.util.Locale;

@Entity
public class Usuario extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    private Rol rol;
    private boolean activo = true;
    /** Va en cada JWT; al subir, los tokens ya emitidos dejan de servir (ver SesionVigente). */
    private int sesionVersion;

    protected Usuario() {
    }

    public Usuario(String email, String passwordHash, Rol rol) {
        this.email = normalizarEmail(email);
        this.passwordHash = passwordHash;
        this.rol = rol;
    }

    public static String normalizarEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    public void cambiarPassword(String nuevoHash) {
        this.passwordHash = nuevoHash;
        this.sesionVersion++;
    }

    /** Una cuenta inactiva no puede iniciar sesión, y las sesiones que tenía abiertas no reviven al reactivarla. */
    public void cambiarActivo(boolean activo) {
        if (this.activo && !activo) {
            this.sesionVersion++;
        }
        this.activo = activo;
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Rol getRol() {
        return rol;
    }

    public int getSesionVersion() {
        return sesionVersion;
    }

    public boolean isActivo() {
        return activo;
    }
}
