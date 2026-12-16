-- PetSpa: datos de PRUEBA. Solo para staging o local, NUNCA en producción (cuentas con contraseña conocida).
-- Pegar todo en el SQL Editor de Supabase y ejecutar. Es un solo bloque: si algo falla, no queda nada a medias.
-- Para quitarlos: borrar.sql
-- Necesita las migraciones hasta V11 (cinco tamaños): el backend de ese ambiente ya debe estar desplegado.
--
-- Cómo se reconocen (así los encuentra borrar.sql):
--   correos @petspa.test, teléfonos +57300000000X, sedes y servicio que empiezan por [PRUEBA]
-- No toca parametro, plantilla_mensaje, ni las sedes, trabajadores, servicios o tarifas que ya existan.
-- El horario de las sedes [PRUEBA] (todos los días, 07:00 a 19:00) es inventado para probar, no es del negocio.

DO $$
DECLARE
    v_clave    text := 'Prueba123*';   -- contraseña de todas las cuentas de prueba (cámbiala si quieres)
    v_hoy      date := (now() AT TIME ZONE 'America/Bogota')::date;
    v_hash     text;
    v_sedes    bigint[] := '{}';
    v_groomers bigint[] := '{}';
    v_usuarios bigint[] := '{}';   -- usuarios de los groomers
    v_clientes bigint[] := '{}';
    v_mascotas bigint[] := '{}';
    v_servicio bigint;
    v_usuario  bigint;
    v_id       bigint;
    v_dur      integer;
    v_valor    numeric(10, 2);
    v_inicio   timestamptz;
    v_n        integer := 0;
    r          record;
BEGIN
    IF EXISTS (SELECT 1 FROM usuario WHERE email LIKE '%@petspa.test')
       OR EXISTS (SELECT 1 FROM sede WHERE nombre LIKE '[PRUEBA]%') THEN
        RAISE EXCEPTION 'Los datos de prueba ya existen. Ejecuta primero borrar.sql';
    END IF;

    -- BCrypt, el mismo formato que usa el backend (pgcrypto ya viene en Supabase)
    v_hash := extensions.crypt(v_clave, extensions.gen_salt('bf', 10));

    -- Sedes, abiertas todos los días
    FOR r IN SELECT * FROM (VALUES
        (1, '[PRUEBA] Sede Norte', 'Calle de prueba 1 # 1-01'),
        (2, '[PRUEBA] Sede Sur',   'Calle de prueba 2 # 2-02')
    ) AS t(n, nombre, direccion) ORDER BY n LOOP
        INSERT INTO sede (nombre, direccion) VALUES (r.nombre, r.direccion) RETURNING id INTO v_id;
        v_sedes := v_sedes || v_id;
        INSERT INTO horario_sede (sede_id, dia_semana, hora_apertura, hora_cierre)
        SELECT v_id, d, '07:00', '19:00' FROM generate_series(1, 7) d;
    END LOOP;

    -- Dos groomers: el 1 siempre en la Sede Norte y el 2 siempre en la Sede Sur
    FOR r IN SELECT * FROM (VALUES
        (1, 'groomer1@petspa.test', 'Gabriela Prueba'),
        (2, 'groomer2@petspa.test', 'Andrés Prueba')
    ) AS t(n, email, nombre) ORDER BY n LOOP
        INSERT INTO usuario (email, password_hash, rol) VALUES (r.email, v_hash, 'GROOMER') RETURNING id INTO v_usuario;
        v_usuarios := v_usuarios || v_usuario;
        INSERT INTO groomer (usuario_id, nombre) VALUES (v_usuario, r.nombre) RETURNING id INTO v_id;
        v_groomers := v_groomers || v_id;
        INSERT INTO asignacion_trabajador (groomer_id, dia_semana, sede_id)
        SELECT v_id, d, v_sedes[r.n] FROM generate_series(1, 7) d;
    END LOOP;

    -- Una ausencia de ejemplo (en 10 días, Sede Sur queda sin cupo ese día)
    INSERT INTO ausencia (groomer_id, fecha_desde, fecha_hasta) VALUES (v_groomers[2], v_hoy + 10, v_hoy + 10);

    -- Clientes. El 4 es sin cuenta, como los que registra un groomer en el local
    FOR r IN SELECT * FROM (VALUES
        (1, 'cliente1@petspa.test', 'Carolina Prueba', '+573000000001', false),
        (2, 'cliente2@petspa.test', 'Julián Prueba',   '+573000000002', false),
        (3, 'cliente3@petspa.test', 'Marcela Prueba',  '+573000000003', true),
        (4, NULL,                   'Pedro Sin Cuenta', '+573000000004', false)
    ) AS t(n, email, nombre, telefono, complicado) ORDER BY n LOOP
        v_usuario := NULL;
        IF r.email IS NOT NULL THEN
            INSERT INTO usuario (email, password_hash, rol) VALUES (r.email, v_hash, 'CLIENTE') RETURNING id INTO v_usuario;
        END IF;
        INSERT INTO cliente (usuario_id, nombre, telefono, propietario_complicado, autoriza_datos_en, version_politica)
        VALUES (v_usuario, r.nombre, r.telefono, r.complicado,
                CASE WHEN v_usuario IS NOT NULL THEN now() END,
                CASE WHEN v_usuario IS NOT NULL THEN '0.2' END)
        RETURNING id INTO v_id;
        v_clientes := v_clientes || v_id;
    END LOOP;

    -- Mascotas: razas de la lista del formulario y los cinco tamaños. Coco y Thor no tienen citas
    FOR r IN SELECT * FROM (VALUES
        (1, 1, 'Luna',  'Poodle miniatura',   'PEQUENO', 'TRANQUILO', false, 'Alérgica a un champú perfumado'),
        (2, 1, 'Max',   'Golden retriever',   'GRANDE',  'JUGUETON',  false, NULL),
        (3, 2, 'Kira',  'Schnauzer estándar', 'MEDIANO', 'REACTIVO',  true,  NULL),
        (4, 2, 'Toby',  'Shih tzu',           'PEQUENO', 'TIMIDO',    false, NULL),
        (5, 3, 'Nina',  'Cocker spaniel',     'MEDIANO', 'TRANQUILO', false, NULL),
        (6, 4, 'Rocky', 'Labrador retriever', 'GRANDE',  NULL,        false, NULL),
        (7, 3, 'Coco',  'Chihuahua',          'MINI',    'TIMIDO',    false, NULL),
        (8, 1, 'Thor',  'Gran danés',         'GIGANTE', 'TRANQUILO', false, NULL)
    ) AS t(n, cliente, nombre, raza, tamano, temperamento, agresiva, notas) ORDER BY n LOOP
        INSERT INTO mascota (cliente_id, nombre, raza, tamano, temperamento, agresiva, notas)
        VALUES (v_clientes[r.cliente], r.nombre, r.raza, r.tamano, r.temperamento, r.agresiva, r.notas)
        RETURNING id INTO v_id;
        v_mascotas := v_mascotas || v_id;
    END LOOP;

    -- Servicio: reutiliza el activo con tarifa en pequeño, mediano y grande (los tamaños con citas) y mayor duración.
    -- Si no tiene precio para mini o gigante, Coco y Thor no se pueden agendar hasta que se defina.
    -- Solo si no hay ninguno, crea uno de prueba con los cinco tamaños.
    SELECT s.id INTO v_servicio
    FROM servicio s JOIN tarifa_servicio t ON t.servicio_id = s.id
    WHERE s.activo AND t.tamano IN ('PEQUENO', 'MEDIANO', 'GRANDE')
    GROUP BY s.id HAVING count(*) = 3
    ORDER BY max(t.duracion_min) DESC, s.id LIMIT 1;

    IF v_servicio IS NULL THEN
        INSERT INTO servicio (nombre, descripcion) VALUES ('[PRUEBA] Baño y corte', 'Valores inventados para probar')
        RETURNING id INTO v_servicio;
        INSERT INTO tarifa_servicio (servicio_id, tamano, duracion_min, valor)
        VALUES (v_servicio, 'MINI', 60, 500), (v_servicio, 'PEQUENO', 60, 1000), (v_servicio, 'MEDIANO', 60, 2000),
               (v_servicio, 'GRANDE', 60, 3000), (v_servicio, 'GIGANTE', 60, 4000);
    END IF;

    -- Citas con fechas relativas a hoy. Se insertan directo: NO generan avisos de WhatsApp ni correo.
    FOR r IN SELECT * FROM (VALUES
        -- (días desde hoy, hora, sede, mascota, estado, canal, indicaciones)
        (-7, '09:00', 1, 1, 'ENTREGADA',          'EN_LINEA', NULL),
        (-3, '10:00', 2, 3, 'ENTREGADA',          'WHATSAPP', 'Cortar uñas con cuidado'),
        (-2, '11:00', 1, 4, 'NO_ASISTIO',         'EN_LINEA', NULL),
        (-1, '15:00', 2, 5, 'CANCELADA',          'EN_LINEA', NULL),
        ( 0, '08:00', 1, 2, 'LISTA_PARA_RECOGER', 'LOCAL',    NULL),
        ( 0, '10:00', 1, 1, 'EN_ATENCION',        'EN_LINEA', 'Dejar el pelo de las orejas largo'),
        ( 0, '14:00', 1, 4, 'CONFIRMADA',         'EN_LINEA', NULL),
        ( 0, '09:00', 2, 3, 'RECIBIDA',           'WHATSAPP', NULL),
        ( 0, '16:00', 2, 6, 'CONFIRMADA',         'LOCAL',    NULL),
        ( 1, '09:00', 1, 5, 'CONFIRMADA',         'EN_LINEA', NULL),
        ( 1, '11:00', 2, 2, 'CONFIRMADA',         'EN_LINEA', NULL),
        ( 3, '10:00', 1, 1, 'CONFIRMADA',         'EN_LINEA', NULL),
        ( 7, '15:00', 2, 4, 'CONFIRMADA',         'WHATSAPP', NULL)
    ) AS t(dias, hora, sede, mascota, estado, canal, indicaciones) LOOP
        SELECT t.duracion_min, t.valor INTO v_dur, v_valor
        FROM tarifa_servicio t JOIN mascota m ON m.tamano = t.tamano
        WHERE t.servicio_id = v_servicio AND m.id = v_mascotas[r.mascota];

        v_inicio := ((v_hoy + r.dias) + r.hora::time) AT TIME ZONE 'America/Bogota';
        v_n := v_n + 1;

        INSERT INTO cita (codigo, mascota_id, sede_id, groomer_id, creada_por, canal, estado, inicio, fin, indicaciones,
                          hora_estimada_recogida, hora_llegada, hora_lista, hora_entrega, valor_total, motivo_cancelacion)
        VALUES (
            'PS-TE' || lpad((v_n + 21)::text, 2, '2'),
            v_mascotas[r.mascota],
            v_sedes[r.sede],
            CASE WHEN r.estado IN ('EN_ATENCION', 'LISTA_PARA_RECOGER', 'ENTREGADA') THEN v_groomers[r.sede] END,
            v_usuarios[r.sede],
            r.canal,
            r.estado,
            v_inicio,
            v_inicio + make_interval(mins => v_dur),
            r.indicaciones,
            v_inicio + make_interval(mins => v_dur),
            CASE WHEN r.estado IN ('RECIBIDA', 'EN_ATENCION', 'LISTA_PARA_RECOGER', 'ENTREGADA')
                 THEN least(v_inicio, now()) END,
            CASE r.estado WHEN 'LISTA_PARA_RECOGER' THEN now() - interval '10 minutes'
                          WHEN 'ENTREGADA' THEN v_inicio + make_interval(mins => v_dur) END,
            CASE WHEN r.estado = 'ENTREGADA' THEN v_inicio + make_interval(mins => v_dur + 15) END,
            v_valor,
            CASE WHEN r.estado = 'CANCELADA' THEN 'Cancelada (dato de prueba)' END
        ) RETURNING id INTO v_id;

        INSERT INTO cita_servicio (cita_id, servicio_id, duracion_min, valor) VALUES (v_id, v_servicio, v_dur, v_valor);
    END LOOP;

    RAISE NOTICE 'Listo: 2 sedes, 2 groomers, 4 clientes, 8 mascotas y % citas de prueba', v_n;
END $$;

SELECT c.codigo, to_char(c.inicio AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') AS inicio,
       s.nombre AS sede, m.nombre AS mascota, c.estado
FROM cita c JOIN sede s ON s.id = c.sede_id JOIN mascota m ON m.id = c.mascota_id
WHERE s.nombre LIKE '[PRUEBA]%'
ORDER BY c.inicio;
