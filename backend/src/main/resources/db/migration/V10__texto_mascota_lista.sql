-- El aviso de mascota lista ya no menciona los minutos del plazo de recogida.
-- Solo cambia la plantilla si conserva el texto original (respeta lo que haya editado el administrador).
-- Queda en BORRADOR porque Meta debe registrar el texto nuevo (tiene 2 variables en lugar de 3).
UPDATE plantilla_mensaje
SET texto = '{{1}} ya está lista para recoger en {{2}}. Por favor, recógela puntualmente.',
    estado_meta = 'BORRADOR',
    actualizado_en = now()
WHERE tipo = 'MASCOTA_LISTA'
  AND texto = '{{1}} ya está lista para recoger en {{2}}. Tienes {{3}} minutos para recogerla.';
