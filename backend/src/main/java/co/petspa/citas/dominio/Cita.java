package co.petspa.citas.dominio;

import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.dominio.Sede;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.compartido.dominio.EntidadAuditable;
import co.petspa.servicios.dominio.Servicio;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Cita reservada en una sede (no con un trabajador). {@code groomer} se llena al pasar a EN_ATENCION. */
@Entity
public class Cita extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String codigo;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mascota_id")
    private Mascota mascota;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sede_id")
    private Sede sede;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "groomer_id")
    private Groomer groomer;
    private Long creadaPor;
    @Enumerated(EnumType.STRING)
    private CanalCita canal;
    @Enumerated(EnumType.STRING)
    private EstadoCita estado = EstadoCita.CONFIRMADA;
    private OffsetDateTime inicio;
    private OffsetDateTime fin;
    private String indicaciones;
    private OffsetDateTime horaEstimadaRecogida;
    private OffsetDateTime horaLlegada;
    private OffsetDateTime horaLista;
    private OffsetDateTime horaEntrega;
    private BigDecimal valorTotal;
    /** Minutos de retraso que se le avisaron al cliente. Nulo si va a tiempo. */
    private Short retrasoMin;
    private String motivoCancelacion;
    @Version
    private int version;
    @OneToMany(mappedBy = "cita", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<CitaServicio> servicios = new ArrayList<>();

    /** Duración y valor de un servicio según el tamaño de la mascota, tomados de la tarifa vigente. */
    public record Linea(Servicio servicio, int duracionMin, BigDecimal valor) {
    }

    protected Cita() {
    }

    public Cita(String codigo, Mascota mascota, Sede sede, Long creadaPor, CanalCita canal, OffsetDateTime inicio,
            List<Linea> lineas, String indicaciones) {
        this.codigo = codigo;
        this.mascota = mascota;
        this.sede = sede;
        this.creadaPor = creadaPor;
        this.canal = canal;
        this.inicio = inicio;
        int minutos = lineas.stream().mapToInt(Linea::duracionMin).sum();
        this.fin = inicio.plusMinutes(minutos);
        this.horaEstimadaRecogida = fin;
        this.valorTotal = lineas.stream().map(Linea::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
        lineas.forEach(l -> servicios.add(new CitaServicio(this, l.servicio(), l.duracionMin(), l.valor())));
        cambiarIndicaciones(indicaciones);
    }

    public void cambiarIndicaciones(String indicaciones) {
        this.indicaciones = indicaciones == null || indicaciones.isBlank() ? null : indicaciones.strip();
    }

    /** HU-7: misma duración y servicios (valores congelados), en otra hora o sede. Solo una cita confirmada. */
    public void reprogramar(Sede sede, OffsetDateTime inicio) {
        exigir(EstadoCita.CONFIRMADA, "Solo se puede reprogramar una cita confirmada.");
        long minutos = Duration.between(this.inicio, this.fin).toMinutes();
        this.sede = sede;
        this.inicio = inicio;
        this.fin = inicio.plusMinutes(minutos);
        this.horaEstimadaRecogida = fin;
        this.retrasoMin = null;
    }

    /** El negocio le avisa al cliente que lo atenderá más tarde. La hora de la cita no cambia. */
    public void avisarRetraso(int minutos) {
        exigir(EstadoCita.CONFIRMADA, "Solo se avisa el retraso de una cita confirmada.");
        this.retrasoMin = (short) minutos;
    }

    /** Si se le avisó un retraso y la hora de la cita, contando ese retraso, aún no pasa. */
    public boolean esperaPorRetraso(OffsetDateTime ahora) {
        return retrasoMin != null && !ahora.isAfter(inicio.plusMinutes(retrasoMin));
    }

    public void cancelar(String motivo) {
        pasarA(EstadoCita.CANCELADA);
        this.motivoCancelacion = motivo == null || motivo.isBlank() ? null : motivo.strip();
    }

    /** Check-in (HU-17): registra la hora de llegada. */
    public void recibir(OffsetDateTime ahora) {
        pasarA(EstadoCita.RECIBIDA);
        this.horaLlegada = ahora;
    }

    /** Se asigna el trabajador que la atiende (la reserva es por sede, no por trabajador). */
    public void iniciarAtencion(Groomer groomer) {
        pasarA(EstadoCita.EN_ATENCION);
        this.groomer = groomer;
    }

    public void marcarLista(OffsetDateTime ahora) {
        pasarA(EstadoCita.LISTA_PARA_RECOGER);
        this.horaLista = ahora;
    }

    public void entregar(OffsetDateTime ahora) {
        pasarA(EstadoCita.ENTREGADA);
        this.horaEntrega = ahora;
    }

    /** Solo después de la hora de inicio: antes, el cliente todavía puede llegar. */
    public void marcarNoAsistio(OffsetDateTime ahora) {
        if (estado == EstadoCita.CONFIRMADA && ahora.isBefore(inicio)) {
            throw new TransicionInvalida("La cita aún no empieza: no se puede marcar como no asistió.");
        }
        pasarA(EstadoCita.NO_ASISTIO);
    }

    private void pasarA(EstadoCita destino) {
        if (!estado.puedePasarA(destino)) {
            throw new TransicionInvalida(estado, destino);
        }
        this.estado = destino;
    }

    private void exigir(EstadoCita esperado, String mensaje) {
        if (estado != esperado) {
            throw new TransicionInvalida(mensaje);
        }
    }

    public Long getId() {
        return id;
    }

    public Integer getRetrasoMin() {
        return retrasoMin == null ? null : retrasoMin.intValue();
    }

    public OffsetDateTime getHoraLlegada() {
        return horaLlegada;
    }

    public OffsetDateTime getHoraLista() {
        return horaLista;
    }

    public OffsetDateTime getHoraEntrega() {
        return horaEntrega;
    }

    public String getMotivoCancelacion() {
        return motivoCancelacion;
    }

    public int getVersion() {
        return version;
    }

    public String getCodigo() {
        return codigo;
    }

    public Mascota getMascota() {
        return mascota;
    }

    public Sede getSede() {
        return sede;
    }

    public Groomer getGroomer() {
        return groomer;
    }

    public Long getCreadaPor() {
        return creadaPor;
    }

    public CanalCita getCanal() {
        return canal;
    }

    public EstadoCita getEstado() {
        return estado;
    }

    public OffsetDateTime getInicio() {
        return inicio;
    }

    public OffsetDateTime getFin() {
        return fin;
    }

    public String getIndicaciones() {
        return indicaciones;
    }

    public OffsetDateTime getHoraEstimadaRecogida() {
        return horaEstimadaRecogida;
    }

    public BigDecimal getValorTotal() {
        return valorTotal;
    }

    public List<CitaServicio> getServicios() {
        return Collections.unmodifiableList(servicios);
    }
}
