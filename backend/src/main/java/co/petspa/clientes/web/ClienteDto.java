package co.petspa.clientes.web;

import co.petspa.clientes.dominio.Cliente;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** DTO de clientes. Los del propio cliente nunca incluyen las alertas internas (REQ-24, Ley 1581). */
public final class ClienteDto {

    private static final String MSG_NOMBRE = "Escribe el nombre";
    private static final String MSG_LARGO_NOMBRE = "Máximo 120 caracteres";
    private static final String MSG_LARGO_DIRECCION = "Máximo 200 caracteres";

    private ClienteDto() {
    }

    public record PerfilPeticion(
            @NotBlank(message = MSG_NOMBRE) @Size(max = 120, message = MSG_LARGO_NOMBRE) String nombre,
            @NotNull(message = Cliente.MSG_TELEFONO)
            @Pattern(regexp = Cliente.PATRON_TELEFONO, message = Cliente.MSG_TELEFONO) String telefono,
            @Size(max = 200, message = MSG_LARGO_DIRECCION) String direccion,
            boolean aceptaWhatsapp) {
    }

    public record PerfilRespuesta(Long id, String nombre, String telefono, String direccion, boolean aceptaWhatsapp) {

        static PerfilRespuesta de(Cliente c) {
            return new PerfilRespuesta(c.getId(), c.getNombre(), c.getTelefono(), c.getDireccion(),
                    c.isAceptaWhatsapp());
        }
    }

    /** Solo personal (GROOMER y ADMIN). */
    public record ClientePeticion(
            @NotBlank(message = MSG_NOMBRE) @Size(max = 120, message = MSG_LARGO_NOMBRE) String nombre,
            @NotNull(message = Cliente.MSG_TELEFONO)
            @Pattern(regexp = Cliente.PATRON_TELEFONO, message = Cliente.MSG_TELEFONO) String telefono,
            @Size(max = 200, message = MSG_LARGO_DIRECCION) String direccion,
            boolean aceptaWhatsapp,
            boolean propietarioComplicado) {
    }

    /** Solo personal (HU-18). */
    public record AlertasClientePeticion(@NotNull(message = "Indica si el propietario es complicado") Boolean propietarioComplicado) {
    }

    /** Solo personal (GROOMER y ADMIN). */
    public record ClienteRespuesta(Long id, String nombre, String telefono, String direccion, boolean aceptaWhatsapp,
            boolean propietarioComplicado, boolean tieneCuenta) {

        static ClienteRespuesta de(Cliente c) {
            return new ClienteRespuesta(c.getId(), c.getNombre(), c.getTelefono(), c.getDireccion(),
                    c.isAceptaWhatsapp(), c.isPropietarioComplicado(), c.getUsuarioId() != null);
        }
    }
}
