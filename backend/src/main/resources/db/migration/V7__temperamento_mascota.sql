-- Temperamento de la mascota (opcional): lo elige el dueño o el personal y se muestra al groomer.
ALTER TABLE mascota ADD COLUMN temperamento VARCHAR(20);
ALTER TABLE mascota ADD CONSTRAINT ck_mascota_temperamento
    CHECK (temperamento IN ('TRANQUILO', 'JUGUETON', 'TIMIDO', 'REACTIVO'));
