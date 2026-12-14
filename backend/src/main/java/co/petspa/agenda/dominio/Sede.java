package co.petspa.agenda.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Local donde se atiende. El cliente elige sede, no trabajador (HU-4, HU-5). */
@Entity
public class Sede extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    private String direccion;
    private boolean activa = true;
    @OneToMany(mappedBy = "sede", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("diaSemana")
    private List<HorarioSede> horarios = new ArrayList<>();

    public record Franja(LocalTime apertura, LocalTime cierre) {
    }

    protected Sede() {
    }

    public Sede(String nombre, String direccion) {
        actualizar(nombre, direccion);
    }

    public void actualizar(String nombre, String direccion) {
        this.nombre = nombre.strip();
        this.direccion = direccion.strip();
    }

    public void cambiarEstado(boolean activa) {
        this.activa = activa;
    }

    /** Un día que no venga en {@code semana} queda sin atención. No hay horario por defecto (ERS 4.1). */
    public void definirHorarios(Map<DayOfWeek, Franja> semana) {
        horarios.removeIf(h -> !semana.containsKey(h.getDia()));
        // Se modifica la fila existente en vez de borrarla y crearla: Hibernate inserta antes de borrar y
        // chocaría con UNIQUE (sede_id, dia_semana).
        semana.forEach((dia, franja) -> horario(dia).ifPresentOrElse(
                h -> h.actualizar(franja.apertura(), franja.cierre()),
                () -> horarios.add(new HorarioSede(this, dia, franja.apertura(), franja.cierre()))));
    }

    public Optional<HorarioSede> horario(DayOfWeek dia) {
        return horarios.stream().filter(h -> h.getDia() == dia).findFirst();
    }

    public boolean atiende(DayOfWeek dia) {
        return horario(dia).isPresent();
    }

    public Long getId() {
        return id;
    }

    public String getNombre() {
        return nombre;
    }

    public String getDireccion() {
        return direccion;
    }

    public boolean isActiva() {
        return activa;
    }

    public List<HorarioSede> getHorarios() {
        return horarios.stream().sorted(Comparator.comparing(HorarioSede::getDia)).toList();
    }
}
