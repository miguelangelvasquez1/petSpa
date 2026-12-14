package co.petspa.servicios.servicio;

import co.petspa.compartido.dominio.Tamano;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.servicios.dominio.Servicio;
import co.petspa.servicios.repositorio.ServicioRepositorio;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Catálogo de servicios con tarifas por tamaño (HU-3). */
@Service
public class CatalogoServicio {

    private final ServicioRepositorio servicios;

    CatalogoServicio(ServicioRepositorio servicios) {
        this.servicios = servicios;
    }

    @Transactional(readOnly = true)
    public List<Servicio> listar(boolean incluirInactivos) {
        return incluirInactivos ? servicios.findAllByOrderByNombre() : servicios.findByActivoTrueOrderByNombre();
    }

    @Transactional
    public Servicio crear(String nombre, String descripcion, Map<Tamano, Servicio.Precio> precios) {
        exigirNombreLibre(nombre, null);
        return servicios.saveAndFlush(new Servicio(nombre, descripcion, precios));
    }

    @Transactional
    public Servicio actualizar(Long id, String nombre, String descripcion, Map<Tamano, Servicio.Precio> precios) {
        Servicio servicio = buscar(id);
        exigirNombreLibre(nombre, id);
        servicio.actualizar(nombre, descripcion, precios);
        return servicios.saveAndFlush(servicio);
    }

    @Transactional
    public Servicio cambiarEstado(Long id, boolean activo) {
        Servicio servicio = buscar(id);
        servicio.cambiarEstado(activo);
        return servicio;
    }

    /** Para cotizar una cita: solo los servicios activos de la lista, con sus tarifas. */
    @Transactional(readOnly = true)
    public List<Servicio> activosConTarifas(Collection<Long> ids) {
        return servicios.findConTarifasByIdIn(ids).stream().filter(Servicio::isActivo).toList();
    }

    private Servicio buscar(Long id) {
        return servicios.findConTarifasById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("el servicio"));
    }

    private void exigirNombreLibre(String nombre, Long idPropio) {
        servicios.findByNombreIgnoreCase(nombre.strip()).filter(s -> !s.getId().equals(idPropio)).ifPresent(s -> {
            throw new ErrorNegocio(CodigoError.SERVICIO_DUPLICADO,
                    "Ya existe un servicio llamado \"" + s.getNombre() + "\". Edítalo o usa otro nombre.");
        });
    }
}
