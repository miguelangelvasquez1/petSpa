package co.petspa.clientes.web;

import co.petspa.clientes.dominio.Mascota;
import co.petspa.compartido.dominio.Tamano;
import co.petspa.compartido.seguridad.UsuarioActual;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public final class MascotaDto {

    private MascotaDto() {
    }

    /** {@code clienteId} solo lo usa el personal; para un cliente siempre es él mismo. */
    public record MascotaPeticion(
            Long clienteId,
            @NotBlank(message = "Escribe el nombre") @Size(max = 60, message = "Máximo 60 caracteres") String nombre,
            @NotBlank(message = "Escribe la raza") @Size(max = 60, message = "Máximo 60 caracteres") String raza,
            @NotNull(message = "Elige el tamaño") Tamano tamano,
            @PastOrPresent(message = "La fecha de nacimiento no puede ser futura") LocalDate fechaNacimiento,
            LocalDate vacunacionVence,
            LocalDate desparasitacionVence,
            @Size(max = 500, message = "Máximo 500 caracteres") String notas) {

        Mascota.Datos datos() {
            return new Mascota.Datos(nombre, raza, tamano, fechaNacimiento, vacunacionVence, desparasitacionVence,
                    notas);
        }
    }

    /** HU-18: alertas internas, solo personal. Un valor nulo no cambia. */
    public record AlertasPeticion(Boolean agresiva, Boolean noAdmitir) {
    }

    /** La respuesta depende del rol: el cliente nunca recibe las alertas internas (REQ-24, Ley 1581). */
    public sealed interface MascotaRespuesta {

        static MascotaRespuesta de(Mascota m, UsuarioActual usuario) {
            boolean tieneFoto = m.getFotoRuta() != null;
            boolean tieneCarnet = m.getCarnetRuta() != null;
            if (usuario.esCliente()) {
                return new MascotaDeCliente(m.getId(), m.getClienteId(), m.getNombre(), m.getRaza(), m.getTamano(),
                        m.getFechaNacimiento(), m.getVacunacionVence(), m.getDesparasitacionVence(), m.getNotas(),
                        tieneFoto, tieneCarnet);
            }
            return new MascotaDePersonal(m.getId(), m.getClienteId(), m.getNombre(), m.getRaza(), m.getTamano(),
                    m.getFechaNacimiento(), m.getVacunacionVence(), m.getDesparasitacionVence(), m.getNotas(),
                    tieneFoto, tieneCarnet, m.isAgresiva(), m.isNoAdmitir());
        }
    }

    public record MascotaDeCliente(Long id, Long clienteId, String nombre, String raza, Tamano tamano,
            LocalDate fechaNacimiento, LocalDate vacunacionVence, LocalDate desparasitacionVence, String notas,
            boolean tieneFoto, boolean tieneCarnet) implements MascotaRespuesta {
    }

    public record MascotaDePersonal(Long id, Long clienteId, String nombre, String raza, Tamano tamano,
            LocalDate fechaNacimiento, LocalDate vacunacionVence, LocalDate desparasitacionVence, String notas,
            boolean tieneFoto, boolean tieneCarnet, boolean agresiva, boolean noAdmitir) implements MascotaRespuesta {
    }
}
