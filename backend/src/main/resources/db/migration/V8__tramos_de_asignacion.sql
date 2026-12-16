-- Un trabajador puede tener varios tramos el mismo día (mañana en una sede, tarde en otra).
-- Sin horas = todo el horario de la sede. Que los tramos de un día no se crucen lo valida el servicio.

ALTER TABLE asignacion_trabajador DROP CONSTRAINT uk_asignacion_groomer_dia;
ALTER TABLE asignacion_trabajador ADD COLUMN hora_inicio TIME;
ALTER TABLE asignacion_trabajador ADD COLUMN hora_fin TIME;
ALTER TABLE asignacion_trabajador ADD CONSTRAINT ck_asignacion_horas CHECK (
    (hora_inicio IS NULL AND hora_fin IS NULL)
    OR (hora_inicio IS NOT NULL AND hora_fin IS NOT NULL AND hora_inicio < hora_fin));
CREATE INDEX ix_asignacion_groomer_dia ON asignacion_trabajador (groomer_id, dia_semana);
