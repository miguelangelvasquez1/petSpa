-- Seguridad (17/12/2026).

-- 1. Sesiones revocables: cada JWT lleva la versión con la que se emitió. Al cambiar la contraseña o desactivar la cuenta
--    la versión sube y los tokens anteriores dejan de servir de inmediato.
ALTER TABLE usuario ADD COLUMN sesion_version INTEGER NOT NULL DEFAULT 0;

-- 2. La Data API de Supabase (PostgREST y GraphQL) no se usa: la única puerta a los datos es el backend. Se quitan todos
--    los permisos de sus roles, también los de las tablas futuras. Así, ni la clave pública ni la clave de Storage
--    (service_role, que se salta RLS) sirven para leer las tablas. Fuera de Supabase esos roles no existen.
DO $$
DECLARE
    v_rol text;
BEGIN
    FOR v_rol IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
        EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', v_rol);
        EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', v_rol);
        EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', v_rol);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', v_rol);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', v_rol);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', v_rol);
    END LOOP;
END $$;
