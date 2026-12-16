-- El carnet de vacunación ya no se registra: sin foto, sin fecha de vacunación y sin bloqueo de la agenda.
-- La fecha de desparasitación se conserva como dato opcional (la columna ya admite NULL).
ALTER TABLE mascota DROP COLUMN carnet_ruta;
ALTER TABLE mascota DROP COLUMN vacunacion_vence;
DELETE FROM parametro WHERE clave = 'CARNET_BLOQUEA_AGENDA';
