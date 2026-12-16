# PetSpa: contexto para Claude

Sistema de agendamiento de citas para una peluquería canina. Proyecto de una sola persona (Miguel Vasquez):
no hay Planning Poker, las estimaciones son suyas y el backlog está cerrado (81 puntos).

Contexto completo del dominio, modelo de datos, API y reglas vigentes: **`docs/contexto-proyecto.md`** (leerlo al empezar).
Lo que falta por hacer, las decisiones sin confirmar y las notas del entorno: **`docs/pendientes.md`** (leerlo al empezar y mantenerlo al día).
Cambio visual del frontend (**completo el 14/12/2026**): `docs/plan-visual.md` queda como registro de decisiones. Para una tarea visual leer
sus secciones «Decisiones» y «Notas entre sesiones». Paleta (logo del negocio), fuentes (Nunito e Inter) y componentes: `frontend/src/index.css` y `components/ui.tsx`;
la página `/muestra` (solo en desarrollo) los enseña. Usar solo los tokens, nunca hex sueltos.

## Reglas de trabajo
- Responde siempre en **español**.
- Redacción: **no usar "aprobación"** ni sus variantes en hitos o entregables. Usar "completo", "definitivo" o "vigente".
- **No inventar valores del negocio.** Lo pendiente del ERS 4.1 (duración de medianas, precios, horario y días,
  tolerancia de llegada, plazo de recogida, anticipación para cancelar)
  va en la tabla `parametro`, `tarifa_servicio` y `horario_trabajo` **sin valor por defecto**. Preguntar antes de fijar un valor.
- Si algo es ambiguo y rehacerlo sería costoso, preguntar antes de seguir.
- Todas las herramientas e infraestructura deben ser **gratuitas**.
- Roles: `CLIENTE`, `GROOMER` (agenda y recibe) y `ADMIN`. **No existe Recepcionista.** Un ADMIN puede tener perfil de groomer.
- Ley 1581 de 2012: las alertas internas (`agresiva`, `noAdmitir`, `propietarioComplicado`, observaciones) nunca se envían al rol CLIENTE.

## Stack (ver README.md)
- Backend `backend/`: Java 21, Spring Boot 4.2, Maven, paquete `co.petspa`, módulos por dominio
  (auth, clientes, servicios, agenda, citas, notificaciones, configuracion, reportes, compartido), cada uno con
  `web`, `servicio`, `dominio`, `repositorio`. Errores con `ProblemDetail` (RFC 9457). Zona `America/Bogota`.
- BD: PostgreSQL 17 + Flyway (`db/migration`, **nunca editar una migración ya aplicada**).
- **Sedes y capacidad (cambio del 02/12/2026; manda sobre el MER y la API de Notion donde difieran):**
  - El cliente elige **sede**, ve solo los días en que esa sede atiende y tiene capacidad, y elige la hora. **No elige trabajador.**
  - No hay horario por trabajador. Las tablas son `sede`, `horario_sede` (día y horas), `asignacion_trabajador`
    (tramo: trabajador × día de la semana → sede y horas; varios por día sin cruzarse, sin horas = todo el día de la sede; V8, 15/12/2026) y `ausencia` (trabajador, rango de fechas y horas opcionales por día; V9). Ya no existe la tabla `bloqueo`.
  - Capacidad(sede, fecha, hora) = trabajadores presentes a esa hora menos los ausentes. Es el número de mascotas que se atienden a la vez. Hay relevo entre trabajadores.
  - `cita.sede_id` es obligatorio y `cita.groomer_id` es opcional (se llena al pasar a EN_ATENCION).
  - El cruce se evita por capacidad: `pg_advisory_xact_lock(sede, fecha)`, se vuelve a contar y, si la franja está llena, 409 `FRANJA_NO_DISPONIBLE`.
    Ya no se usa `EXCLUDE` por groomer.
  - Detalle en `backend/src/main/java/co/petspa/agenda/package-info.java` y `citas/package-info.java`.
- Frontend `frontend/`: React 19, TypeScript, Vite, Tailwind 4, React Router, TanStack Query, React Hook Form + Zod; lint con oxlint.
- WhatsApp: Meta Cloud API detrás de la interfaz `CanalMensajeria` (CLOUD_API | MANUAL wa.me | LOG). Por ahora se usa el **número de prueba de Meta**.
- Avisos programados: patrón outbox en la tabla `notificacion` + `POST /api/v1/internal/tareas/ejecutar` (cron externo cada 5 min).
- Hosting: Render (render.yaml) + Supabase (Session pooler). Guía: `docs/guia-despliegue-supabase-render.md`.

## Comandos
- `docker compose up -d` (PostgreSQL :5432 y Mailpit :8025). Docker Desktop debe estar encendido para las pruebas del backend.
- Backend: `cd backend && ./mvnw verify` / `./mvnw spring-boot:run` (perfil dev).
- Frontend: `cd frontend && npm run lint && npm run typecheck && npm test && npm run build`.

## Git
- Solo dos ramas: `main` = producción y `develop` = staging. **No se crean ramas `feature/*`**: se trabaja y se hace commit directo en `develop`;
  cuando staging esté en verde (CI y deploy), se hace merge de `develop` a `main`.
- Conventional Commits en español con el código de la HU: `feat(citas): HU-05 reserva con validación de cruce`.

## Notion (fuente de verdad de la documentación)
Leer **solo** lo necesario para la HU en curso. Usar `notion-update-page` con `update_content` (cambio mínimo) y
confirmar con fetch antes de editar. Las consultas SQL tienen un límite compartido: preferir el modo `rows`/`view` o fetch.

| Recurso | ID / URL |
| --- | --- |
| Página principal | 404497a730c381bd8cc5e066fbc463a0 |
| Plan de trabajo | collection://138aeac9-0192-4d7f-b153-e2995cc0ea7a (Estado: Sin empezar / En curso / Bloqueada / Completada) |
| Requisitos (REQ-1…27) | collection://78944a31-222c-4137-bf67-bbbb312c0558 |
| Historias de usuario (HU-1…19) | collection://e78173a8-801f-46b9-9ea5-0a33cde34468 |
| Casos de uso | collection://6bffea8a-7eea-4863-b07b-5c1767676009 |
| Sprints | collection://7b8220a3-f1f0-4787-b89a-eb516cfeaaeb |
| Casos de prueba | collection://3d216988-c92f-4da8-b92e-efa5af78ceaa |
| Bugs | collection://98304917-8ac8-4bf9-a4cc-7e14986105de |
| ADR | collection://4126d280-37e1-48f8-a99d-3d5ede7571d0 |
| Arquitectura | 404497a730c3814883e9fdb27922ac45 |
| Modelo de datos (MER y diccionario) | 404497a730c381c0a57fdadb9c64ffae |
| Diseño de la API | 404497a730c3819d8332f02559490f49 |
| Diseño UI/UX (wireframes y prototipo) | 404497a730c381d89d19eeff67a921ab |
| Spike WhatsApp | 42a497a730c381209462db53b74ee179 |
| Plan de pruebas | 404497a730c3811c8296ec9ccbbb4405 |
| Metodología (DoR/DoD) | 404497a730c3812091b3fa4d0777750e |

## Sprints (Fase 4)
1. 13 pts: auth por roles, CRUD de clientes y mascotas, catálogo de servicios (migración V1).
2. 19 pts: sedes, horario de sedes, asignación de trabajadores por día, disponibilidad por capacidad y reserva con indicaciones (V2).
3. 26 pts: agenda, estados, notificaciones y WhatsApp (V3).
4. 23 pts: administración, reportes y pulido (V4).

Al terminar una HU: marcarla en Notion, actualizar sus casos de prueba y dar un resumen corto (qué se hizo, dónde y qué sigue).
