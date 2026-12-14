package co.petspa.notificaciones.dominio;

import static co.petspa.notificaciones.dominio.Variable.CODIGO;
import static co.petspa.notificaciones.dominio.Variable.FECHA;
import static co.petspa.notificaciones.dominio.Variable.HORA;
import static co.petspa.notificaciones.dominio.Variable.HORA_RECOGIDA;
import static co.petspa.notificaciones.dominio.Variable.MASCOTA;
import static co.petspa.notificaciones.dominio.Variable.PLAZO_RECOGIDA_MIN;
import static co.petspa.notificaciones.dominio.Variable.SEDE;
import static co.petspa.notificaciones.dominio.Variable.SERVICIO;
import static co.petspa.notificaciones.dominio.Variable.TOLERANCIA_MIN;

import java.util.List;

/** Tipos de aviso. {@code variables.get(n - 1)} es lo que va en {{n}} (HU-15: solo variables permitidas). */
public enum TipoPlantilla {
    CONFIRMACION("Tu cita en PetSpa quedó confirmada",
            MASCOTA, SERVICIO, SEDE, FECHA, HORA, HORA_RECOGIDA, TOLERANCIA_MIN, CODIGO),
    RECORDATORIO("Recordatorio de tu cita en PetSpa", MASCOTA, SERVICIO, SEDE, FECHA, HORA, HORA_RECOGIDA,
            TOLERANCIA_MIN),
    MASCOTA_LISTA("Tu mascota está lista", MASCOTA, SEDE, PLAZO_RECOGIDA_MIN),
    SEGUNDO_AVISO("Tu mascota te sigue esperando", MASCOTA, SEDE),
    ADELANTAR_CITA("Se liberó un espacio en PetSpa", MASCOTA, SEDE, FECHA, HORA);

    private final String asunto;
    private final List<Variable> variables;

    TipoPlantilla(String asunto, Variable... variables) {
        this.asunto = asunto;
        this.variables = List.of(variables);
    }

    /** Asunto del correo cuando el aviso sale por el canal secundario. */
    public String asunto() {
        return asunto;
    }

    public List<Variable> variables() {
        return variables;
    }
}
