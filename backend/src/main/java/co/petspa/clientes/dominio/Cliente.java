package co.petspa.clientes.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.OffsetDateTime;

/** Propietario de mascotas. Puede existir sin cuenta si lo registró el personal (HU-6). */
@Entity
public class Cliente extends EntidadAuditable {

    /** Colombia en formato E.164. */
    public static final String PATRON_TELEFONO = "\\+57\\d{10}";
    public static final String MSG_TELEFONO = "Escribe un celular de 10 dígitos";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long usuarioId;
    private String nombre;
    private String telefono;
    private String direccion;
    private boolean propietarioComplicado;
    private OffsetDateTime autorizaDatosEn;
    private String versionPolitica;
    private boolean aceptaWhatsapp;

    protected Cliente() {
    }

    public Cliente(String nombre, String telefono, String direccion, boolean aceptaWhatsapp) {
        actualizar(nombre, telefono, direccion, aceptaWhatsapp);
    }

    public void actualizar(String nombre, String telefono, String direccion, boolean aceptaWhatsapp) {
        this.nombre = nombre.strip();
        this.telefono = telefono;
        this.direccion = direccion == null || direccion.isBlank() ? null : direccion.strip();
        this.aceptaWhatsapp = aceptaWhatsapp;
    }

    /** Asocia la cuenta y deja constancia de la autorización de datos (REQ-19). */
    public void vincularCuenta(Long usuarioId, String versionPolitica, OffsetDateTime autorizadoEn) {
        this.usuarioId = usuarioId;
        this.versionPolitica = versionPolitica;
        this.autorizaDatosEn = autorizadoEn;
    }

    /** HU-18: alerta interna, solo para el personal. Devuelve true si cambió. */
    public boolean marcarComplicado(boolean propietarioComplicado) {
        boolean cambio = this.propietarioComplicado != propietarioComplicado;
        this.propietarioComplicado = propietarioComplicado;
        return cambio;
    }

    public Long getId() {
        return id;
    }

    public Long getUsuarioId() {
        return usuarioId;
    }

    public String getNombre() {
        return nombre;
    }

    public String getTelefono() {
        return telefono;
    }

    public String getDireccion() {
        return direccion;
    }

    public boolean isPropietarioComplicado() {
        return propietarioComplicado;
    }

    public boolean isAceptaWhatsapp() {
        return aceptaWhatsapp;
    }
}
