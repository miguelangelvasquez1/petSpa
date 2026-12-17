-- «Cerrar sesión» anula el token en el servidor. Cada JWT lleva un identificador (jti); al cerrar sesión se guarda aquí y
-- deja de servir, sin tocar las sesiones de los demás dispositivos. Solo hace falta conservarlo hasta que el token vence.
CREATE TABLE sesion_cerrada (
    jti       UUID        PRIMARY KEY,
    expira_en TIMESTAMPTZ NOT NULL
);
COMMENT ON TABLE sesion_cerrada IS 'JWT anulados con «Cerrar sesión» que aún no vencen';
CREATE INDEX ix_sesion_cerrada_expira_en ON sesion_cerrada (expira_en);
ALTER TABLE sesion_cerrada ENABLE ROW LEVEL SECURITY;
