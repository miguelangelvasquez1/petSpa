-- Sprint 4 (HU-10, HU-11, HU-13, HU-14, HU-18, HU-19): registro de alertas internas, avisos a los clientes
-- agendados (adelantar cita y retraso) e índices de reportes.
-- NUNCA editar esta migración una vez aplicada: los cambios van en una versión nueva.

-- HU-18: cada vez que el personal marca o quita una alerta interna queda la fecha y el autor.
-- Nunca se muestra al rol CLIENTE (Ley 1581). "agresiva" y "no admitir" son de la mascota; "propietario complicado",
-- del cliente.
CREATE TABLE cambio_alerta (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mascota_id     BIGINT       CONSTRAINT fk_cambio_alerta_mascota REFERENCES mascota (id) ON DELETE RESTRICT,
    cliente_id     BIGINT       CONSTRAINT fk_cambio_alerta_cliente REFERENCES cliente (id) ON DELETE RESTRICT,
    alerta         VARCHAR(25)  NOT NULL CONSTRAINT ck_cambio_alerta_tipo CHECK (alerta IN (
                                    'AGRESIVA', 'NO_ADMITIR', 'PROPIETARIO_COMPLICADO')),
    activa         BOOLEAN      NOT NULL,
    autor_id       BIGINT       NOT NULL CONSTRAINT fk_cambio_alerta_autor REFERENCES usuario (id) ON DELETE RESTRICT,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_cambio_alerta_destino CHECK (
        (alerta = 'PROPIETARIO_COMPLICADO' AND cliente_id IS NOT NULL AND mascota_id IS NULL)
        OR (alerta <> 'PROPIETARIO_COMPLICADO' AND mascota_id IS NOT NULL AND cliente_id IS NULL))
);
CREATE INDEX ix_cambio_alerta_mascota ON cambio_alerta (mascota_id, creado_en DESC) WHERE mascota_id IS NOT NULL;
CREATE INDEX ix_cambio_alerta_cliente ON cambio_alerta (cliente_id, creado_en DESC) WHERE cliente_id IS NOT NULL;

-- HU-14: aviso de retraso a los clientes siguientes del día. ADELANTAR_CITA (ya sembrada en V3) ofrece la franja
-- que liberó una cita cancelada o con inasistencia.
ALTER TABLE plantilla_mensaje DROP CONSTRAINT ck_plantilla_tipo;
ALTER TABLE plantilla_mensaje ADD CONSTRAINT ck_plantilla_tipo CHECK (tipo IN (
    'CONFIRMACION', 'RECORDATORIO', 'MASCOTA_LISTA', 'SEGUNDO_AVISO', 'ADELANTAR_CITA', 'RETRASO'));
ALTER TABLE notificacion DROP CONSTRAINT ck_notificacion_tipo;
ALTER TABLE notificacion ADD CONSTRAINT ck_notificacion_tipo CHECK (tipo IN (
    'CONFIRMACION', 'RECORDATORIO', 'MASCOTA_LISTA', 'SEGUNDO_AVISO', 'ADELANTAR_CITA', 'RETRASO'));

-- Texto de partida en BORRADOR: el ADMIN lo ajusta y lo registra en Meta (REQ-27).
INSERT INTO plantilla_mensaje (tipo, nombre_meta, idioma, texto) VALUES
    ('RETRASO', 'petspa_retraso', 'es',
        'Hola. En {{2}} vamos con un retraso de unos {{4}} minutos: la cita de {{1}} de las {{3}} podría empezar un poco más tarde. Gracias por tu paciencia.');

ALTER TABLE notificacion
    ADD COLUMN cita_origen_id BIGINT CONSTRAINT fk_notificacion_cita_origen REFERENCES cita (id) ON DELETE RESTRICT,
    ADD COLUMN retraso_min    SMALLINT CONSTRAINT ck_notificacion_retraso CHECK (retraso_min BETWEEN 5 AND 240);
COMMENT ON COLUMN notificacion.cita_origen_id IS
    'ADELANTAR_CITA: cita cancelada o con inasistencia que liberó la franja. RETRASO: cita que se retrasa';
COMMENT ON COLUMN notificacion.retraso_min IS 'Solo RETRASO: minutos de retraso que indicó el personal';
CREATE INDEX ix_notificacion_origen ON notificacion (cita_origen_id) WHERE cita_origen_id IS NOT NULL;

-- HU-10: observaciones de una cita en el historial de la mascota.
CREATE INDEX ix_observacion_cita ON observacion (cita_id) WHERE cita_id IS NOT NULL;

-- HU-11: reporte de citas e ingresos por periodo (filtra por inicio y agrupa por estado, sede y trabajador).
CREATE INDEX ix_cita_inicio ON cita (inicio) INCLUDE (estado, sede_id, groomer_id, valor_total);

ALTER TABLE cambio_alerta ENABLE ROW LEVEL SECURITY;
