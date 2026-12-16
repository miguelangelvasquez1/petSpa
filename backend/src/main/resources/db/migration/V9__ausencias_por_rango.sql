-- La ausencia pasa de un día a un rango de fechas, con horas opcionales que aplican a cada día del rango.
-- Sin horas = días completos. Que dos ausencias del mismo trabajador no se crucen lo valida el servicio.

ALTER TABLE ausencia DROP CONSTRAINT uk_ausencia_groomer_fecha;
ALTER TABLE ausencia RENAME COLUMN fecha TO fecha_desde;
ALTER TABLE ausencia ADD COLUMN fecha_hasta DATE;
UPDATE ausencia SET fecha_hasta = fecha_desde;
ALTER TABLE ausencia ALTER COLUMN fecha_hasta SET NOT NULL;
ALTER TABLE ausencia ADD COLUMN hora_inicio TIME;
ALTER TABLE ausencia ADD COLUMN hora_fin TIME;
ALTER TABLE ausencia ADD CONSTRAINT ck_ausencia_fechas CHECK (fecha_desde <= fecha_hasta);
ALTER TABLE ausencia ADD CONSTRAINT ck_ausencia_horas CHECK (
    (hora_inicio IS NULL AND hora_fin IS NULL)
    OR (hora_inicio IS NOT NULL AND hora_fin IS NOT NULL AND hora_inicio < hora_fin));
CREATE INDEX ix_ausencia_groomer_fecha ON ausencia (groomer_id, fecha_desde);
