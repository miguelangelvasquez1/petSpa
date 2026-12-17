package co.petspa.notificaciones.servicio;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Despacha el outbox sin esperar al cron (hasta 5 min) cuando el aviso es urgente. Corre después de guardar y en otro
 * hilo; si falla, los avisos siguen en cola y los envía el cron.
 */
@Component
class EnvioInmediato {

    record Pedido() {
    }

    private final DespachadorAvisos despachador;

    EnvioInmediato(DespachadorAvisos despachador) {
        this.despachador = despachador;
    }

    @Async
    @TransactionalEventListener
    void enviar(Pedido pedido) {
        despachador.ejecutar();
    }
}
