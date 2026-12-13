-- Sprint 2 (HU-4, HU-5, HU-6, HU-16): sedes, horario por sede, trabajadores y su asignación semanal, ausencias y citas.
-- Modelo por capacidad (cambio del 02/12/2026): el cliente elige sede, no trabajador. No hay horario por trabajador.
-- NUNCA editar esta migración una vez aplicada: los cambios van en una versión nueva.

CREATE TABLE sede (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre         VARCHAR(80)  NOT NULL,
    direccion      VARCHAR(200) NOT NULL,
    activa         BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uk_sede_nombre ON sede (lower(nombre));

-- Sin fila para un día = la sede no atiende ese día. No hay horario por defecto (ERS 4.1).
CREATE TABLE horario_sede (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sede_id        BIGINT      NOT NULL CONSTRAINT fk_horario_sede REFERENCES sede (id) ON DELETE RESTRICT,
    dia_semana     SMALLINT    NOT NULL CONSTRAINT ck_horario_dia CHECK (dia_semana BETWEEN 1 AND 7),
    hora_apertura  TIME        NOT NULL,
    hora_cierre    TIME        NOT NULL,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_horario_horas CHECK (hora_apertura < hora_cierre),
    CONSTRAINT uk_horario_sede_dia UNIQUE (sede_id, dia_semana)
);
COMMENT ON COLUMN horario_sede.dia_semana IS '1 = lunes … 7 = domingo (ISO-8601)';

-- Perfil de trabajador. El usuario puede ser GROOMER o ADMIN (un administrador también puede atender).
CREATE TABLE groomer (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id     BIGINT       NOT NULL CONSTRAINT uk_groomer_usuario UNIQUE
                                CONSTRAINT fk_groomer_usuario REFERENCES usuario (id) ON DELETE RESTRICT,
    nombre         VARCHAR(120) NOT NULL,
    activo         BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- En qué sede trabaja cada trabajador cada día de la semana. Sin fila = descansa ese día.
-- La regla "solo a sedes que atienden ese día" se valida en el servicio (depende de horario_sede).
CREATE TABLE asignacion_trabajador (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    groomer_id     BIGINT      NOT NULL CONSTRAINT fk_asignacion_groomer REFERENCES groomer (id) ON DELETE RESTRICT,
    dia_semana     SMALLINT    NOT NULL CONSTRAINT ck_asignacion_dia CHECK (dia_semana BETWEEN 1 AND 7),
    sede_id        BIGINT      NOT NULL CONSTRAINT fk_asignacion_sede REFERENCES sede (id) ON DELETE RESTRICT,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uk_asignacion_groomer_dia UNIQUE (groomer_id, dia_semana)
);
CREATE INDEX ix_asignacion_sede_dia ON asignacion_trabajador (sede_id, dia_semana);

-- Vacaciones, incapacidad u otra falta de un día completo. No se guarda el motivo: puede ser un dato de salud (Ley 1581).
CREATE TABLE ausencia (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    groomer_id     BIGINT      NOT NULL CONSTRAINT fk_ausencia_groomer REFERENCES groomer (id) ON DELETE RESTRICT,
    fecha          DATE        NOT NULL,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uk_ausencia_groomer_fecha UNIQUE (groomer_id, fecha)
);
CREATE INDEX ix_ausencia_fecha ON ausencia (fecha);

CREATE TABLE cita (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo                 VARCHAR(7)     NOT NULL CONSTRAINT uk_cita_codigo UNIQUE,
    mascota_id             BIGINT         NOT NULL CONSTRAINT fk_cita_mascota REFERENCES mascota (id) ON DELETE RESTRICT,
    sede_id                BIGINT         NOT NULL CONSTRAINT fk_cita_sede REFERENCES sede (id) ON DELETE RESTRICT,
    groomer_id             BIGINT         CONSTRAINT fk_cita_groomer REFERENCES groomer (id) ON DELETE RESTRICT,
    creada_por             BIGINT         NOT NULL CONSTRAINT fk_cita_creada_por REFERENCES usuario (id) ON DELETE RESTRICT,
    canal                  VARCHAR(10)    NOT NULL CONSTRAINT ck_cita_canal CHECK (canal IN ('EN_LINEA', 'WHATSAPP', 'LOCAL')),
    estado                 VARCHAR(20)    NOT NULL DEFAULT 'CONFIRMADA' CONSTRAINT ck_cita_estado CHECK (estado IN (
                               'CONFIRMADA', 'RECIBIDA', 'EN_ATENCION', 'LISTA_PARA_RECOGER', 'ENTREGADA', 'CANCELADA', 'NO_ASISTIO')),
    inicio                 TIMESTAMPTZ    NOT NULL,
    fin                    TIMESTAMPTZ    NOT NULL,
    indicaciones           VARCHAR(1000),
    hora_estimada_recogida TIMESTAMPTZ,
    hora_llegada           TIMESTAMPTZ,
    hora_lista             TIMESTAMPTZ,
    hora_entrega           TIMESTAMPTZ,
    valor_total            NUMERIC(10, 2) NOT NULL CONSTRAINT ck_cita_valor CHECK (valor_total >= 0),
    motivo_cancelacion     VARCHAR(300),
    version                INTEGER        NOT NULL DEFAULT 0,
    creado_en              TIMESTAMPTZ    NOT NULL DEFAULT now(),
    actualizado_en         TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT ck_cita_intervalo CHECK (fin > inicio)
);
COMMENT ON COLUMN cita.codigo IS 'Código corto (PS-7K3M) para dictarlo en el check-in';
COMMENT ON COLUMN cita.groomer_id IS 'Trabajador que la atiende; se llena al pasar a EN_ATENCION';
COMMENT ON COLUMN cita.indicaciones IS 'Lo que el cliente pide que le hagan a la mascota (HU-16)';
COMMENT ON COLUMN cita.version IS 'Bloqueo optimista';
-- El cruce se evita por capacidad con pg_advisory_xact_lock(sede, fecha); no hay EXCLUDE por trabajador.
CREATE INDEX ix_cita_sede_inicio ON cita (sede_id, inicio);
CREATE INDEX ix_cita_mascota_inicio ON cita (mascota_id, inicio DESC);
CREATE INDEX ix_cita_lista_para_recoger ON cita (estado) WHERE estado = 'LISTA_PARA_RECOGER';

-- Duración y valor se congelan al reservar: un cambio de tarifa no altera las citas ya agendadas.
CREATE TABLE cita_servicio (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cita_id        BIGINT         NOT NULL CONSTRAINT fk_cita_servicio_cita REFERENCES cita (id) ON DELETE RESTRICT,
    servicio_id    BIGINT         NOT NULL CONSTRAINT fk_cita_servicio_servicio REFERENCES servicio (id) ON DELETE RESTRICT,
    duracion_min   INTEGER        NOT NULL CONSTRAINT ck_cita_servicio_duracion CHECK (duracion_min > 0),
    valor          NUMERIC(10, 2) NOT NULL CONSTRAINT ck_cita_servicio_valor CHECK (valor >= 0),
    creado_en      TIMESTAMPTZ    NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT uk_cita_servicio UNIQUE (cita_id, servicio_id)
);

-- Igual que en V1: RLS activo y sin políticas cierra la API REST pública de Supabase.
ALTER TABLE sede ENABLE ROW LEVEL SECURITY;
ALTER TABLE horario_sede ENABLE ROW LEVEL SECURITY;
ALTER TABLE groomer ENABLE ROW LEVEL SECURITY;
ALTER TABLE asignacion_trabajador ENABLE ROW LEVEL SECURITY;
ALTER TABLE ausencia ENABLE ROW LEVEL SECURITY;
ALTER TABLE cita ENABLE ROW LEVEL SECURITY;
ALTER TABLE cita_servicio ENABLE ROW LEVEL SECURITY;
