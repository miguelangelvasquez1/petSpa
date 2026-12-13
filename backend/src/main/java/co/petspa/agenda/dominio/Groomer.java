package co.petspa.agenda.dominio;

import co.petspa.auth.dominio.Usuario;
import co.petspa.compartido.dominio.EntidadAuditable;
import co.petspa.compartido.seguridad.Rol;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;

/** Perfil de trabajador (groomer). Su cuenta puede tener rol GROOMER o ADMIN. */
@Entity
public class Groomer extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;
    private String nombre;
    private boolean activo = true;

    protected Groomer() {
    }

    public Groomer(Usuario usuario, String nombre) {
        this.usuario = usuario;
        this.nombre = nombre.strip();
    }

    /** Un trabajador inactivo no cuenta para la capacidad. Si su cuenta es solo de trabajador, tampoco puede ingresar. */
    public void cambiarEstado(boolean activo) {
        this.activo = activo;
        if (usuario.getRol() == Rol.GROOMER) {
            usuario.cambiarActivo(activo);
        }
    }

    public Long getId() {
        return id;
    }

    public Usuario getUsuario() {
        return usuario;
    }

    public String getNombre() {
        return nombre;
    }

    public boolean isActivo() {
        return activo;
    }
}
