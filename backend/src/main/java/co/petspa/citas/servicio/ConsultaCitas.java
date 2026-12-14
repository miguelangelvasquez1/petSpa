package co.petspa.citas.servicio;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.clientes.servicio.ClienteServicio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Consulta de citas y edición de indicaciones (HU-5, HU-16). El cliente solo ve las de sus mascotas. */
@Service
public class ConsultaCitas {

    private final CitaRepositorio citas;
    private final ClienteServicio clientes;
    private final ZoneId zona;

    ConsultaCitas(CitaRepositorio citas, ClienteServicio clientes, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.citas = citas;
        this.clientes = clientes;
        this.zona = zona;
    }

    @Transactional(readOnly = true)
    public Cita buscar(UsuarioActual usuario, Long id) {
        return citas.findDetalleById(id)
                .filter(c -> !usuario.esCliente()
                        || c.getMascota().getClienteId().equals(clientes.deUsuario(usuario.id()).getId()))
                .orElseThrow(() -> ErrorNegocio.noEncontrado("la cita"));
    }

    /** El cliente recibe todas las suyas; el personal, las de un rango de fechas (y sede, si la indica). */
    @Transactional(readOnly = true)
    public List<Cita> listar(UsuarioActual usuario, LocalDate desde, LocalDate hasta, Long sedeId) {
        if (usuario.esCliente()) {
            return citas.findByMascotaClienteIdOrderByInicioDesc(clientes.deUsuario(usuario.id()).getId());
        }
        if (desde == null || hasta == null || hasta.isBefore(desde) || desde.plusDays(62).isBefore(hasta)) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "Indica un rango de fechas (desde y hasta) de máximo 62 días.");
        }
        OffsetDateTime inicio = desde.atStartOfDay(zona).toOffsetDateTime();
        return citas.entre(inicio, hasta.plusDays(1).atStartOfDay(zona).toOffsetDateTime(), sedeId);
    }

    /** HU-16: el cliente edita las indicaciones de una cita confirmada que aún no empieza; el personal, de cualquiera. */
    @Transactional
    public Cita cambiarIndicaciones(UsuarioActual usuario, Long id, String indicaciones) {
        Cita cita = buscar(usuario, id);
        if (usuario.esCliente() && (cita.getEstado() != EstadoCita.CONFIRMADA
                || !cita.getInicio().isAfter(OffsetDateTime.now(zona)))) {
            throw new ErrorNegocio(CodigoError.CONFLICTO,
                    "Solo puedes cambiar las indicaciones antes de la cita. Cuéntaselas al trabajador al llegar.");
        }
        cita.cambiarIndicaciones(indicaciones);
        return citas.saveAndFlush(cita);
    }
}
