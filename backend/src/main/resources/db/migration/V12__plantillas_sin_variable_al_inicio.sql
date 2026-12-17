-- Meta no acepta plantillas que empiecen o terminen con una variable.
-- MASCOTA_LISTA y SEGUNDO_AVISO empezaban con {{1}}: se les antepone un saludo.
-- Solo cambian si conservan el texto de origen (respeta lo que haya editado el administrador).
-- Quedan en BORRADOR porque Meta debe registrar el texto nuevo.
UPDATE plantilla_mensaje
SET texto = 'Hola. {{1}} ya está lista para recoger en {{2}}. Por favor, recógela puntualmente.',
    estado_meta = 'BORRADOR',
    actualizado_en = now()
WHERE tipo = 'MASCOTA_LISTA'
  AND texto = '{{1}} ya está lista para recoger en {{2}}. Por favor, recógela puntualmente.';

UPDATE plantilla_mensaje
SET texto = 'Hola. {{1}} te sigue esperando en {{2}}. Por favor, recógela lo antes posible.',
    estado_meta = 'BORRADOR',
    actualizado_en = now()
WHERE tipo = 'SEGUNDO_AVISO'
  AND texto = '{{1}} te sigue esperando en {{2}}. Por favor, recógela lo antes posible.';
