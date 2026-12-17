package co.petspa.notificaciones.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.Duration;
import java.time.OffsetDateTime;

/** Aviso en el outbox. Lo envía el cron; máximo 3 intentos con espera creciente. */
@Entity
public class Notificacion extends EntidadAuditable {

    public static final int MAX_INTENTOS = 3;
    private static final Duration ESPERA_REINTENTO = Duration.ofMinutes(5);
    private static final int MAX_ERROR = 500;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long citaId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plantilla_id")
    private PlantillaMensaje plantilla;
    @Enumerated(EnumType.STRING)
    private TipoPlantilla tipo;
    @Enumerated(EnumType.STRING)
    private CanalNotificacion canal;
    private String destino;
    @Enumerated(EnumType.STRING)
    private EstadoNotificacion estado = EstadoNotificacion.PROGRAMADA;
    private OffsetDateTime programadaPara;
    private OffsetDateTime enviadaEn;
    private String proveedorMsgId;
    private short intentos;
    private String texto;
    private String error;
    /** HU-14: la cita que liberó la franja (ADELANTAR_CITA) o la que se retrasa (RETRASO); nula si el
     * retraso es de un trabajador («Voy tarde»). */
    private Long citaOrigenId;
    /** HU-14: solo RETRASO. */
    private Short retrasoMin;

    protected Notificacion() {
    }

    public Notificacion(Long citaId, PlantillaMensaje plantilla, CanalNotificacion canal, String destino,
            OffsetDateTime programadaPara) {
        this.citaId = citaId;
        this.plantilla = plantilla;
        this.tipo = plantilla.getTipo();
        this.canal = canal;
        this.destino = destino;
        this.programadaPara = programadaPara;
    }

    /** HU-14: aviso a un cliente agendado a partir de otra cita del mismo día. */
    public static Notificacion aAgendado(Long citaId, PlantillaMensaje plantilla, CanalNotificacion canal, String destino,
            OffsetDateTime programadaPara, Long citaOrigenId, Integer retrasoMin) {
        Notificacion n = new Notificacion(citaId, plantilla, canal, destino, programadaPara);
        n.citaOrigenId = citaOrigenId;
        n.retrasoMin = retrasoMin == null ? null : retrasoMin.shortValue();
        return n;
    }

    /** El mismo aviso por otro canal (respaldo por correo de un WhatsApp fallido). */
    public Notificacion porOtroCanal(CanalNotificacion otroCanal, String otroDestino, OffsetDateTime cuando) {
        return aAgendado(citaId, plantilla, otroCanal, otroDestino, cuando, citaOrigenId,
                retrasoMin == null ? null : retrasoMin.intValue());
    }

    public void enviada(String proveedorMsgId, String texto, OffsetDateTime ahora) {
        this.estado = EstadoNotificacion.ENVIADA;
        this.proveedorMsgId = proveedorMsgId;
        this.texto = texto;
        this.enviadaEn = ahora;
        this.intentos++;
        this.error = null;
    }

    /** Devuelve true si ya no se reintentará (queda FALLIDA). */
    public boolean fallo(String error, String texto, boolean reintentable, OffsetDateTime ahora) {
        this.intentos++;
        this.error = recortar(error);
        if (texto != null) {
            this.texto = texto;
        }
        if (reintentable && intentos < MAX_INTENTOS) {
            this.programadaPara = ahora.plus(ESPERA_REINTENTO.multipliedBy(intentos));
            return false;
        }
        this.estado = EstadoNotificacion.FALLIDA;
        return true;
    }

    public void cancelar() {
        this.estado = EstadoNotificacion.CANCELADA;
    }

    /** Reintento manual desde la agenda: vuelve a la cola con los intentos en cero. */
    public void reintentar(OffsetDateTime ahora) {
        this.estado = EstadoNotificacion.PROGRAMADA;
        this.programadaPara = ahora;
        this.intentos = 0;
        this.error = null;
    }

    public void reprogramarPara(OffsetDateTime cuando) {
        this.programadaPara = cuando;
    }

    /** Estado que informa Meta por el webhook. */
    public void estadoProveedor(EstadoNotificacion nuevo, String error) {
        if (estado.avanzaA(nuevo)) {
            this.estado = nuevo;
            if (nuevo == EstadoNotificacion.FALLIDA) {
                this.error = recortar(error);
            }
        }
    }

    private static String recortar(String texto) {
        return texto == null || texto.length() <= MAX_ERROR ? texto : texto.substring(0, MAX_ERROR);
    }

    public Long getId() {
        return id;
    }

    public Long getCitaId() {
        return citaId;
    }

    public PlantillaMensaje getPlantilla() {
        return plantilla;
    }

    public TipoPlantilla getTipo() {
        return tipo;
    }

    public CanalNotificacion getCanal() {
        return canal;
    }

    public String getDestino() {
        return destino;
    }

    public EstadoNotificacion getEstado() {
        return estado;
    }

    public OffsetDateTime getProgramadaPara() {
        return programadaPara;
    }

    public OffsetDateTime getEnviadaEn() {
        return enviadaEn;
    }

    public int getIntentos() {
        return intentos;
    }

    public String getTexto() {
        return texto;
    }

    public String getError() {
        return error;
    }

    public Long getCitaOrigenId() {
        return citaOrigenId;
    }

    public Integer getRetrasoMin() {
        return retrasoMin == null ? null : retrasoMin.intValue();
    }
}
