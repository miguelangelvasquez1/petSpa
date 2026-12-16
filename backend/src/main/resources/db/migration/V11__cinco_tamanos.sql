-- Cinco tamaños por peso (16/12/2026): MINI (< 5 kg), PEQUENO (5-10), MEDIANO (11-25), GRANDE (26-40), GIGANTE (> 40).
-- Las mascotas y tarifas que ya existen conservan su valor; MINI y GIGANTE empiezan sin tarifa (precio por confirmar).
ALTER TABLE mascota DROP CONSTRAINT ck_mascota_tamano;
ALTER TABLE mascota ADD CONSTRAINT ck_mascota_tamano CHECK (tamano IN ('MINI', 'PEQUENO', 'MEDIANO', 'GRANDE', 'GIGANTE'));

ALTER TABLE tarifa_servicio DROP CONSTRAINT ck_tarifa_tamano;
ALTER TABLE tarifa_servicio ADD CONSTRAINT ck_tarifa_tamano CHECK (tamano IN ('MINI', 'PEQUENO', 'MEDIANO', 'GRANDE', 'GIGANTE'));
