package co.petspa.clientes.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import co.petspa.compartido.dominio.Tamano;
import co.petspa.compartido.dominio.Temperamento;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDate;

@Entity
public class Mascota extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long clienteId;
    private String nombre;
    private String raza;
    @Enumerated(EnumType.STRING)
    private Tamano tamano;
    private LocalDate fechaNacimiento;
    private String fotoRuta;
    private LocalDate desparasitacionVence;
    @Enumerated(EnumType.STRING)
    private Temperamento temperamento;
    private String notas;
    private boolean agresiva;
    private boolean noAdmitir;
    private boolean activa = true;

    /** Datos que edita el dueño o el personal. Las alertas internas van por otro camino (HU-18). */
    public record Datos(String nombre, String raza, Tamano tamano, LocalDate fechaNacimiento,
            LocalDate desparasitacionVence, Temperamento temperamento, String notas) {
    }

    protected Mascota() {
    }

    public Mascota(Long clienteId, Datos datos) {
        this.clienteId = clienteId;
        actualizar(datos);
    }

    public void actualizar(Datos datos) {
        this.nombre = datos.nombre().strip();
        this.raza = datos.raza().strip();
        this.tamano = datos.tamano();
        this.fechaNacimiento = datos.fechaNacimiento();
        this.desparasitacionVence = datos.desparasitacionVence();
        this.temperamento = datos.temperamento();
        this.notas = datos.notas() == null || datos.notas().isBlank() ? null : datos.notas().strip();
    }

    /** HU-18: solo el personal. Devuelve true si cambió. */
    public boolean marcarAgresiva(boolean agresiva) {
        boolean cambio = this.agresiva != agresiva;
        this.agresiva = agresiva;
        return cambio;
    }

    /** HU-18: impide agendarla en línea (422 MASCOTA_NO_ADMITIDA). Devuelve true si cambió. */
    public boolean marcarNoAdmitir(boolean noAdmitir) {
        boolean cambio = this.noAdmitir != noAdmitir;
        this.noAdmitir = noAdmitir;
        return cambio;
    }

    /** Borrado lógico: conserva el historial de citas. Pierde la foto para no ocupar el cupo ni el almacenamiento. */
    public void inactivar() {
        this.activa = false;
        this.fotoRuta = null;
    }

    public Long getId() {
        return id;
    }

    public Long getClienteId() {
        return clienteId;
    }

    public String getNombre() {
        return nombre;
    }

    public String getRaza() {
        return raza;
    }

    public Tamano getTamano() {
        return tamano;
    }

    public LocalDate getFechaNacimiento() {
        return fechaNacimiento;
    }

    public String getFotoRuta() {
        return fotoRuta;
    }

    public LocalDate getDesparasitacionVence() {
        return desparasitacionVence;
    }

    public Temperamento getTemperamento() {
        return temperamento;
    }

    public String getNotas() {
        return notas;
    }

    public boolean isAgresiva() {
        return agresiva;
    }

    public boolean isNoAdmitir() {
        return noAdmitir;
    }
}
