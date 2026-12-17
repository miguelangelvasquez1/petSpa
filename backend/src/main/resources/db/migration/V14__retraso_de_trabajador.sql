-- Retraso de un trabajador («Voy tarde»): es una ausencia por horas, del inicio de su turno a la hora en que llega.
-- La marca la distingue de una ausencia normal para poder actualizarla o quitarla cuando el trabajador llega.
ALTER TABLE ausencia ADD COLUMN es_retraso BOOLEAN NOT NULL DEFAULT false;
COMMENT ON COLUMN ausencia.es_retraso IS 'El trabajador llega tarde a su turno: hora_fin es la hora estimada de llegada';

-- Con un retraso avisado, el cliente puede reprogramar o cancelar sin el plazo ANTICIPACION_CANCELAR_H.
ALTER TABLE cita ADD COLUMN retraso_min SMALLINT CONSTRAINT ck_cita_retraso CHECK (retraso_min BETWEEN 5 AND 240);
COMMENT ON COLUMN cita.retraso_min IS 'Minutos de retraso que se le avisaron al cliente; NULL al reprogramar';

-- El aviso le cuenta al cliente sus opciones. Solo cambia si conserva el texto de origen y aún no se registra en Meta.
UPDATE plantilla_mensaje
SET texto = 'Hola. En {{2}} vamos con un retraso de unos {{4}} minutos: la cita de {{1}} de las {{3}} podría empezar un poco más tarde. Si no puedes esperar, puedes reprogramarla o cancelarla en «Mis citas», sin importar el plazo, o escribirnos. Gracias por tu paciencia.',
    actualizado_en = now()
WHERE tipo = 'RETRASO'
  AND estado_meta = 'BORRADOR'
  AND texto = 'Hola. En {{2}} vamos con un retraso de unos {{4}} minutos: la cita de {{1}} de las {{3}} podría empezar un poco más tarde. Gracias por tu paciencia.';
