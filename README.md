# 🐾 PetSpa: agendamiento de citas para peluquería canina

Aplicación web para que los clientes agenden servicios de peluquería para sus perros, que los groomers
gestionen la agenda del día y que los avisos (confirmación, recordatorio, "mascota lista") lleguen por WhatsApp.

> **Estado:** Fase 4 (Desarrollo). Sprint 1 implementado: cuentas y roles, clientes y mascotas, y catálogo de servicios.
>
> La documentación funcional y de diseño (ERS, HU, casos de uso, arquitectura, ADR, modelo de datos,
> API, wireframes) vive en **Notion**. Ver [docs/README.md](docs/README.md).

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, React Hook Form + Zod; instalable como PWA (vite-plugin-pwa) |
| Backend | Java 21, Spring Boot 4.2 (Web MVC, Data JPA, Security, Validation, Actuator, Mail), springdoc-openapi |
| Base de datos | PostgreSQL 17 + Flyway (Supabase en la nube, Docker en local) |
| Mensajería | WhatsApp Cloud API (Meta), con respaldo manual `wa.me` |
| CI/CD | GitHub Actions + autodeploy en Render |
| Hosting | Render (API en Docker y SPA estática) + Supabase (BD y archivos), todo en capa gratuita |

## Estructura

```text
petSpa/
├── backend/                 API REST Spring Boot (co.petspa)
│   ├── src/main/java/co/petspa/
│   │   ├── auth/            registro, login JWT, recuperación de contraseña
│   │   ├── clientes/        propietarios, mascotas, alertas, historial
│   │   ├── servicios/       catálogo y tarifas por tamaño
│   │   ├── agenda/          sedes, horario de sede, asignación de trabajadores, capacidad
│   │   ├── citas/           reservas, estados, check-in, recogidas
│   │   ├── notificaciones/  outbox, plantillas, WhatsApp
│   │   ├── configuracion/   parámetros del negocio
│   │   ├── reportes/        citas e ingresos
│   │   └── compartido/      seguridad, errores, utilidades
│   ├── src/main/resources/
│   │   ├── application*.yml perfiles: dev (local) y prod (Render)
│   │   └── db/migration/    migraciones Flyway (V1__..., V2__...)
│   └── Dockerfile
├── frontend/                SPA React + Vite
│   └── src/
│       ├── api/             cliente HTTP y tipos de la API
│       ├── components/      componentes reutilizables (UI)
│       ├── features/        auth, mascotas, citas, agenda, admin
│       ├── lib/             utilidades (fechas, formato de moneda)
│       ├── routes/          rutas y protección por rol
│       └── test/            configuración de pruebas
├── docs/                    índice de la documentación (Notion)
├── .github/                 CI, respaldo diario, Dependabot, plantilla de PR
├── docker-compose.yml       PostgreSQL + Mailpit para desarrollo
├── render.yaml              Blueprint de producción (workspace de Render)
└── render-staging.yaml      Blueprint de staging (otro workspace)
```

## Requisitos

- Java 21 (JDK)
- Node.js 24 y npm
- Docker Desktop (PostgreSQL local y pruebas con Testcontainers)
- Git

## Puesta en marcha local

```bash
# 1. Servicios de apoyo (PostgreSQL en :5432 y Mailpit en :8025)
docker compose up -d

# 2. Backend → http://localhost:8080 (perfil dev por defecto)
cd backend
./mvnw spring-boot:run          # Windows: mvnw.cmd spring-boot:run

# 3. Frontend → http://localhost:5173
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

| URL local | Qué es |
| --- | --- |
| http://localhost:5173 | Aplicación web |
| http://localhost:8080/actuator/health | Estado de la API |
| http://localhost:8080/swagger-ui.html | Documentación interactiva de la API |
| http://localhost:8025 | Correos de prueba (Mailpit) |

Administrador local (lo crea el perfil `dev` en el primer arranque): `admin@petspa.local` / `admin-local-2027`.

## Pruebas y calidad

```bash
cd backend  && ./mvnw verify                       # JUnit + Testcontainers (requiere Docker encendido)
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

El workflow [`ci.yml`](.github/workflows/ci.yml) ejecuta lo mismo en cada push y PR a `main` y `develop`.

## Flujo de trabajo (Git)

- Solo dos ramas: `main` = producción (único entorno desplegado) y `develop` = rama de trabajo. **No se crean ramas `feature/*`**:
  se hace commit directo en `develop` y, con CI en verde, se hace merge de `develop` a `main`.
- Commits con [Conventional Commits](https://www.conventionalcommits.org/es/): `feat(citas): HU-05 reserva con validación de cruce`.
- Las migraciones Flyway ya aplicadas **no se editan**; los cambios van en una nueva versión.

## Despliegue

Guía paso a paso: [docs/guia-despliegue-supabase-render.md](docs/guia-despliegue-supabase-render.md). Resumen:

1. Crear dos proyectos en Supabase (staging y producción) y copiar los datos de conexión JDBC del *Session pooler*.
2. En Render: **New → Blueprint** → este repositorio; completar las variables marcadas como `sync: false`
   (ver [.env.example](.env.example)).
3. En cron-job.org: `POST https://petspa-api-34pf.onrender.com/api/v1/internal/tareas/ejecutar` cada 5 min con
   el encabezado `X-Cron-Token` (se activa en el Sprint 3).
4. En GitHub → Settings → Secrets: `PROD_DB_URL` y `BACKUP_PASSPHRASE` para el respaldo diario.

## Reglas del negocio pendientes

Los valores que el ERS (sección 4.1) deja por confirmar (duración de razas medianas, precios, horario,
tolerancia de llegada, plazo de recogida, anticipación para cancelar) **no se
escriben en el código**: se guardan como parámetros configurables (`parametro`, `tarifa_servicio`,
`horario_trabajo`) que el administrador define desde la aplicación.

## Datos personales

El sistema trata datos personales bajo la Ley 1581 de 2012 (REQ-19): consentimiento explícito al registrarse,
archivos en un bucket privado, respaldos cifrados y secretos fuera del repositorio.
