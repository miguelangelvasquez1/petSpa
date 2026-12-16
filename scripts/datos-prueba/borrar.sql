-- PetSpa: quita los datos de PRUEBA creados por sembrar.sql, y lo que se haya generado sobre ellos al usar la app
-- (citas, avisos, observaciones, alertas, mascotas nuevas, asignaciones y ausencias).
-- Borra toda cita de una mascota de prueba o en una sede [PRUEBA].
-- Pegar todo en el SQL Editor de Supabase y ejecutar. Es un solo bloque: si algo falla, no se borra nada.

DO $$
DECLARE
    v_usuarios bigint[];
    v_clientes bigint[];
    v_mascotas bigint[];
    v_sedes    bigint[];
    v_groomers bigint[];
    v_citas    bigint[];
    v_admin    bigint;
BEGIN
    SELECT coalesce(array_agg(id), '{}') INTO v_usuarios FROM usuario WHERE email LIKE '%@petspa.test';
    SELECT coalesce(array_agg(id), '{}') INTO v_clientes FROM cliente
        WHERE usuario_id = ANY (v_usuarios) OR telefono LIKE '+5730000000__';
    SELECT coalesce(array_agg(id), '{}') INTO v_mascotas FROM mascota WHERE cliente_id = ANY (v_clientes);
    SELECT coalesce(array_agg(id), '{}') INTO v_sedes FROM sede WHERE nombre LIKE '[PRUEBA]%';
    SELECT coalesce(array_agg(id), '{}') INTO v_groomers FROM groomer WHERE usuario_id = ANY (v_usuarios);
    SELECT coalesce(array_agg(id), '{}') INTO v_citas FROM cita
        WHERE mascota_id = ANY (v_mascotas) OR sede_id = ANY (v_sedes);

    DELETE FROM notificacion WHERE cita_id = ANY (v_citas) OR cita_origen_id = ANY (v_citas);
    DELETE FROM observacion
        WHERE cita_id = ANY (v_citas) OR mascota_id = ANY (v_mascotas) OR autor_id = ANY (v_usuarios);
    DELETE FROM cambio_alerta
        WHERE mascota_id = ANY (v_mascotas) OR cliente_id = ANY (v_clientes) OR autor_id = ANY (v_usuarios);
    DELETE FROM cita_servicio WHERE cita_id = ANY (v_citas);
    DELETE FROM cita WHERE id = ANY (v_citas);

    -- Citas reales en las que participó una cuenta de prueba: se conservan y solo se les quita la referencia
    UPDATE cita SET groomer_id = NULL WHERE groomer_id = ANY (v_groomers);
    SELECT id INTO v_admin FROM usuario WHERE rol = 'ADMIN' AND NOT id = ANY (v_usuarios) ORDER BY id LIMIT 1;
    UPDATE cita SET creada_por = v_admin WHERE creada_por = ANY (v_usuarios);

    DELETE FROM mascota WHERE id = ANY (v_mascotas);
    DELETE FROM cliente WHERE id = ANY (v_clientes);
    DELETE FROM ausencia WHERE groomer_id = ANY (v_groomers);
    DELETE FROM asignacion_trabajador WHERE groomer_id = ANY (v_groomers) OR sede_id = ANY (v_sedes);
    DELETE FROM horario_sede WHERE sede_id = ANY (v_sedes);
    DELETE FROM groomer WHERE id = ANY (v_groomers);
    DELETE FROM sede WHERE id = ANY (v_sedes);
    DELETE FROM token_recuperacion WHERE usuario_id = ANY (v_usuarios);
    DELETE FROM usuario WHERE id = ANY (v_usuarios);

    -- El servicio de prueba solo existe si no había ninguno con tarifas; si una cita real lo usó, queda inactivo
    UPDATE servicio SET activo = FALSE WHERE nombre LIKE '[PRUEBA]%';
    DELETE FROM tarifa_servicio t USING servicio s
        WHERE t.servicio_id = s.id AND s.nombre LIKE '[PRUEBA]%'
          AND NOT EXISTS (SELECT 1 FROM cita_servicio cs WHERE cs.servicio_id = s.id);
    DELETE FROM servicio s
        WHERE s.nombre LIKE '[PRUEBA]%' AND NOT EXISTS (SELECT 1 FROM cita_servicio cs WHERE cs.servicio_id = s.id);

    RAISE NOTICE 'Datos de prueba borrados (% citas)', cardinality(v_citas);
END $$;
