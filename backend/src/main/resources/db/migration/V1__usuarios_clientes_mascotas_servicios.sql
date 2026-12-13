-- Sprint 1 (HU-1, HU-2, HU-3): usuarios, clientes, mascotas, catálogo de servicios y recuperación de contraseña.
-- NUNCA editar esta migración una vez aplicada: los cambios van en una versión nueva.

CREATE TABLE usuario (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email          VARCHAR(160) NOT NULL,
    password_hash  VARCHAR(100) NOT NULL,
    rol            VARCHAR(10)  NOT NULL CONSTRAINT ck_usuario_rol CHECK (rol IN ('CLIENTE', 'GROOMER', 'ADMIN')),
    activo         BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uk_usuario_email ON usuario (lower(email));

CREATE TABLE cliente (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id             BIGINT CONSTRAINT uk_cliente_usuario UNIQUE
                                  CONSTRAINT fk_cliente_usuario REFERENCES usuario (id) ON DELETE RESTRICT,
    nombre                 VARCHAR(120) NOT NULL,
    telefono               VARCHAR(16)  NOT NULL CONSTRAINT uk_cliente_telefono UNIQUE,
    direccion              VARCHAR(200),
    propietario_complicado BOOLEAN      NOT NULL DEFAULT FALSE,
    autoriza_datos_en      TIMESTAMPTZ,
    version_politica       VARCHAR(10),
    acepta_whatsapp        BOOLEAN      NOT NULL DEFAULT FALSE,
    creado_en              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    -- REQ-19: no puede existir una cuenta de cliente sin autorización de tratamiento de datos.
    CONSTRAINT ck_cliente_autorizacion CHECK (
        usuario_id IS NULL OR (autoriza_datos_en IS NOT NULL AND version_politica IS NOT NULL))
);
COMMENT ON COLUMN cliente.usuario_id IS 'Nulo si lo registró un groomer sin crearle cuenta (HU-6)';
COMMENT ON COLUMN cliente.propietario_complicado IS 'Alerta interna (REQ-24): nunca se envía al rol CLIENTE';

CREATE TABLE mascota (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id            BIGINT      NOT NULL CONSTRAINT fk_mascota_cliente REFERENCES cliente (id) ON DELETE RESTRICT,
    nombre                VARCHAR(60) NOT NULL,
    raza                  VARCHAR(60) NOT NULL,
    tamano                VARCHAR(8)  NOT NULL CONSTRAINT ck_mascota_tamano CHECK (tamano IN ('PEQUENO', 'MEDIANO', 'GRANDE')),
    fecha_nacimiento      DATE,
    foto_ruta             VARCHAR(255),
    carnet_ruta           VARCHAR(255),
    vacunacion_vence      DATE,
    desparasitacion_vence DATE,
    notas                 VARCHAR(500),
    agresiva              BOOLEAN     NOT NULL DEFAULT FALSE,
    no_admitir            BOOLEAN     NOT NULL DEFAULT FALSE,
    activa                BOOLEAN     NOT NULL DEFAULT TRUE,
    creado_en             TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_mascota_cliente ON mascota (cliente_id);
CREATE INDEX ix_mascota_nombre ON mascota (lower(nombre));
COMMENT ON COLUMN mascota.notas IS 'Lo que cuenta el dueño (alergias, temperamento; HU-2). No confundir con la tabla observacion, que es interna';
COMMENT ON COLUMN mascota.agresiva IS 'Alerta interna (REQ-24): nunca se envía al rol CLIENTE';
COMMENT ON COLUMN mascota.no_admitir IS 'Alerta interna (REQ-24): nunca se envía al rol CLIENTE';

CREATE TABLE servicio (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre         VARCHAR(80) NOT NULL,
    descripcion    VARCHAR(300),
    activo         BOOLEAN     NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uk_servicio_nombre ON servicio (lower(nombre));

-- Sin fila para un tamaño = tarifa pendiente de definir por el negocio (ERS 4.1). No hay valores por defecto.
CREATE TABLE tarifa_servicio (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    servicio_id    BIGINT         NOT NULL CONSTRAINT fk_tarifa_servicio REFERENCES servicio (id) ON DELETE RESTRICT,
    tamano         VARCHAR(8)     NOT NULL CONSTRAINT ck_tarifa_tamano CHECK (tamano IN ('PEQUENO', 'MEDIANO', 'GRANDE')),
    duracion_min   INTEGER        NOT NULL CONSTRAINT ck_tarifa_duracion CHECK (duracion_min > 0),
    valor          NUMERIC(10, 2) NOT NULL CONSTRAINT ck_tarifa_valor CHECK (valor >= 0),
    creado_en      TIMESTAMPTZ    NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT uk_tarifa_servicio_tamano UNIQUE (servicio_id, tamano)
);

CREATE TABLE token_recuperacion (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id     BIGINT      NOT NULL CONSTRAINT fk_token_usuario REFERENCES usuario (id) ON DELETE RESTRICT,
    token_hash     VARCHAR(64) NOT NULL CONSTRAINT uk_token_hash UNIQUE,
    expira_en      TIMESTAMPTZ NOT NULL,
    usado_en       TIMESTAMPTZ,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_token_usuario ON token_recuperacion (usuario_id);

-- Supabase publica el esquema `public` por su API REST. Con RLS activo y sin políticas, esa vía queda cerrada;
-- el backend no se ve afectado porque se conecta como dueño de las tablas.
ALTER TABLE usuario ENABLE ROW LEVEL SECURITY;
ALTER TABLE cliente ENABLE ROW LEVEL SECURITY;
ALTER TABLE mascota ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicio ENABLE ROW LEVEL SECURITY;
ALTER TABLE tarifa_servicio ENABLE ROW LEVEL SECURITY;
ALTER TABLE token_recuperacion ENABLE ROW LEVEL SECURITY;
