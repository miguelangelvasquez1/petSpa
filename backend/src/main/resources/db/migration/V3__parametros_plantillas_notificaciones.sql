-- Sprint 3 (HU-7, HU-8, HU-9, HU-12, HU-15, HU-17): parámetros del negocio, plantillas de WhatsApp,
-- notificaciones (patrón outbox) y observaciones de la mascota (las usa HU-18 en el Sprint 4).
-- NUNCA editar esta migración una vez aplicada: los cambios van en una versión nueva.

-- Valor NULL = pendiente de definir por el negocio (ERS 4.1). No hay valores por defecto inventados.
CREATE TABLE parametro (
    clave          VARCHAR(40)  PRIMARY KEY,
    valor          VARCHAR(200),
    tipo           VARCHAR(10)  NOT NULL CONSTRAINT ck_parametro_tipo CHECK (tipo IN ('ENTERO', 'BOOLEANO', 'TEXTO')),
    editable       BOOLEAN      NOT NULL DEFAULT TRUE,
    descripcion    VARCHAR(300) NOT NULL,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ  NOT NULL DEFAULT now()
);
COMMENT ON COLUMN parametro.valor IS 'NULL = pendiente: la API responde 422 PARAMETRO_PENDIENTE donde se necesite';

INSERT INTO parametro (clave, valor, tipo, editable, descripcion) VALUES
    ('ZONA_HORARIA', 'America/Bogota', 'TEXTO', FALSE, 'Zona horaria del negocio'),
    -- Decisiones del negocio del 13/12/2026 (antes en petspa.agenda.* del application.yml)
    ('ANTICIPACION_MINIMA_MIN', '30', 'ENTERO', TRUE,
        'Minutos mínimos entre ahora y el inicio de una cita que el cliente reserva en línea'),
    ('DIAS_VISIBLES', '14', 'ENTERO', TRUE, 'Días hacia adelante (hoy incluido) que ve el cliente al agendar'),
    -- Pendientes del ERS 4.1
    ('TOLERANCIA_LLEGADA_MIN', NULL, 'ENTERO', TRUE, 'Minutos de tolerancia para llegar después de la hora de la cita'),
    ('PLAZO_RECOGIDA_MIN', NULL, 'ENTERO', TRUE,
        'Minutos para recoger a la mascota después del aviso de lista; al vencer se envía el segundo aviso'),
    ('ANTICIPACION_CANCELAR_H', NULL, 'ENTERO', TRUE,
        'Horas de anticipación con que el cliente puede cancelar o reprogramar en línea'),
    ('ANTICIPACION_RECORDATORIO_H', NULL, 'ENTERO', TRUE, 'Horas antes de la cita en que se envía el recordatorio'),
    ('CARNET_BLOQUEA_AGENDA', NULL, 'BOOLEANO', TRUE, 'Si el carnet de vacunación vencido impide agendar');

-- Una plantilla por tipo. El texto usa {{n}} como en Meta; las variables permitidas por tipo están en el código.
-- Los textos iniciales son borradores para revisar y registrar en Meta (REQ-27).
CREATE TABLE plantilla_mensaje (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo           VARCHAR(20)   NOT NULL CONSTRAINT uk_plantilla_tipo UNIQUE
                                 CONSTRAINT ck_plantilla_tipo CHECK (tipo IN (
                                     'CONFIRMACION', 'RECORDATORIO', 'MASCOTA_LISTA', 'SEGUNDO_AVISO', 'ADELANTAR_CITA')),
    nombre_meta    VARCHAR(512)  NOT NULL,
    idioma         VARCHAR(10)   NOT NULL,
    texto          VARCHAR(1024) NOT NULL,
    estado_meta    VARCHAR(12)   NOT NULL DEFAULT 'BORRADOR' CONSTRAINT ck_plantilla_estado CHECK (estado_meta IN (
                                     'BORRADOR', 'EN_REVISION', 'VIGENTE', 'RECHAZADA')),
    creado_en      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ   NOT NULL DEFAULT now()
);

INSERT INTO plantilla_mensaje (tipo, nombre_meta, idioma, texto) VALUES
    ('CONFIRMACION', 'petspa_confirmacion', 'es',
        'Hola. La cita de {{1}} ({{2}}) quedó confirmada en {{3}} el {{4}}. Llega a las {{5}}, la hora estimada de recogida es {{6}} y la tolerancia de llegada es de {{7}} minutos. Código de la cita: {{8}}.'),
    ('RECORDATORIO', 'petspa_recordatorio', 'es',
        'Te recordamos la cita de {{1}} ({{2}}) en {{3}} el {{4}} a las {{5}}, con recogida estimada a las {{6}} y tolerancia de llegada de {{7}} minutos.'),
    ('MASCOTA_LISTA', 'petspa_mascota_lista', 'es',
        '{{1}} ya está lista para recoger en {{2}}. Tienes {{3}} minutos para recogerla.'),
    ('SEGUNDO_AVISO', 'petspa_segundo_aviso', 'es',
        '{{1}} te sigue esperando en {{2}}. Por favor, recógela lo antes posible.'),
    ('ADELANTAR_CITA', 'petspa_adelantar_cita', 'es',
        'Hola. Para la cita de {{1}}: se liberó un espacio en {{2}} el {{3}} a las {{4}}, por si quieres adelantarla. Escríbenos por este medio.');

-- Outbox: se escribe en la misma transacción que la cita y la envía el cron (POST /internal/tareas/ejecutar).
CREATE TABLE notificacion (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cita_id          BIGINT        NOT NULL CONSTRAINT fk_notificacion_cita REFERENCES cita (id) ON DELETE RESTRICT,
    plantilla_id     BIGINT        NOT NULL CONSTRAINT fk_notificacion_plantilla REFERENCES plantilla_mensaje (id)
                                   ON DELETE RESTRICT,
    tipo             VARCHAR(20)   NOT NULL CONSTRAINT ck_notificacion_tipo CHECK (tipo IN (
                                       'CONFIRMACION', 'RECORDATORIO', 'MASCOTA_LISTA', 'SEGUNDO_AVISO', 'ADELANTAR_CITA')),
    canal            VARCHAR(10)   NOT NULL CONSTRAINT ck_notificacion_canal CHECK (canal IN ('WHATSAPP', 'EMAIL', 'MANUAL')),
    destino          VARCHAR(254)  NOT NULL,
    estado           VARCHAR(12)   NOT NULL DEFAULT 'PROGRAMADA' CONSTRAINT ck_notificacion_estado CHECK (estado IN (
                                       'PROGRAMADA', 'ENVIADA', 'ENTREGADA', 'LEIDA', 'FALLIDA', 'CANCELADA')),
    programada_para  TIMESTAMPTZ   NOT NULL,
    enviada_en       TIMESTAMPTZ,
    proveedor_msg_id VARCHAR(128)  CONSTRAINT uk_notificacion_proveedor UNIQUE,
    intentos         SMALLINT      NOT NULL DEFAULT 0 CONSTRAINT ck_notificacion_intentos CHECK (intentos BETWEEN 0 AND 3),
    texto            VARCHAR(1024),
    error            VARCHAR(500),
    creado_en        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    actualizado_en   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
COMMENT ON COLUMN notificacion.destino IS 'Celular E.164 (WHATSAPP, MANUAL) o correo (EMAIL)';
COMMENT ON COLUMN notificacion.texto IS 'Texto tal como se envió, para el enlace manual y el historial';
CREATE INDEX ix_notificacion_pendiente ON notificacion (estado, programada_para) WHERE estado = 'PROGRAMADA';
CREATE INDEX ix_notificacion_cita ON notificacion (cita_id);

-- Observaciones del personal sobre la mascota (HU-18, Sprint 4). Nunca se muestran al rol CLIENTE (Ley 1581).
CREATE TABLE observacion (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mascota_id     BIGINT        NOT NULL CONSTRAINT fk_observacion_mascota REFERENCES mascota (id) ON DELETE RESTRICT,
    cita_id        BIGINT        CONSTRAINT fk_observacion_cita REFERENCES cita (id) ON DELETE RESTRICT,
    autor_id       BIGINT        NOT NULL CONSTRAINT fk_observacion_autor REFERENCES usuario (id) ON DELETE RESTRICT,
    texto          VARCHAR(1000) NOT NULL,
    creado_en      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX ix_observacion_mascota ON observacion (mascota_id, creado_en DESC);

ALTER TABLE parametro ENABLE ROW LEVEL SECURITY;
ALTER TABLE plantilla_mensaje ENABLE ROW LEVEL SECURITY;
ALTER TABLE notificacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE observacion ENABLE ROW LEVEL SECURITY;
