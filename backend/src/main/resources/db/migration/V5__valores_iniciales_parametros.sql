-- Valores iniciales de los parámetros que V3 dejó pendientes (decisión del dueño, 14/12/2026).
-- Solo se llenan los que siguen en NULL: si el administrador ya fijó un valor, no se toca.
-- Todos se pueden cambiar después en Configuración.
UPDATE parametro SET valor = '30', actualizado_en = now() WHERE clave = 'PLAZO_RECOGIDA_MIN' AND valor IS NULL;
UPDATE parametro SET valor = '30', actualizado_en = now() WHERE clave = 'TOLERANCIA_LLEGADA_MIN' AND valor IS NULL;
UPDATE parametro SET valor = '2', actualizado_en = now() WHERE clave = 'ANTICIPACION_CANCELAR_H' AND valor IS NULL;
UPDATE parametro SET valor = '1', actualizado_en = now() WHERE clave = 'ANTICIPACION_RECORDATORIO_H' AND valor IS NULL;
UPDATE parametro SET valor = 'false', actualizado_en = now() WHERE clave = 'CARNET_BLOQUEA_AGENDA' AND valor IS NULL;
