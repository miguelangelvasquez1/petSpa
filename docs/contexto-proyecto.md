# Contexto del proyecto PetSpa (para sesiones de desarrollo)

Resumen autocontenido del dominio, el modelo de datos, la API y las reglas. Desde la Fase 4 **la fuente de verdad es el código**;
Notion conserva el histórico (ERS, HU, ADR). Donde Notion y este archivo difieran, manda este archivo
(cambio de sedes y capacidad del 02/12/2026 y decisiones del 11/12/2026).

## 1. Qué es

Aplicación web para una peluquería canina. El cliente agenda; el groomer gestiona la agenda del día y recibe a las mascotas;
los avisos salen por WhatsApp. Proyecto de una sola persona; backlog cerrado (19 HU, 81 puntos, 4 sprints, go-live 13/03/2027).

## 2. Roles

| Rol | Puede |
| --- | --- |
| `CLIENTE` | Registrarse, gestionar sus mascotas, agendar, reprogramar y cancelar sus citas |
| `GROOMER` | Agenda y recepción: ver agenda, check-in, cambiar estados, registrar clientes y citas por teléfono o en el local, observaciones |
| `ADMIN` | Todo lo del groomer (si tiene perfil de groomer) + servicios y tarifas, sedes, horarios, asignaciones, parámetros, plantillas, reportes |

No existe Recepcionista. Un `ADMIN` puede tener perfil de groomer.

## 3. Reglas del negocio

- El cliente elige **sede**, ve solo los días en que esa sede atiende y tiene capacidad, y elige la hora. **No elige trabajador.**
- **Servicio:** es uno solo con todo incluido. Duración y precio dependen del **tamaño** de la mascota por peso (V11): `MINI` (< 5 kg), `PEQUENO` (5-10), `MEDIANO` (11-25), `GRANDE` (26-40) y `GIGANTE` (> 40); no de la raza.
  La raza se elige de una lista (`frontend/src/features/mascotas/razas.ts`, con el peso típico de un adulto) o se escribe en «Otra raza»; la lista solo recomienda el tamaño.
  El catálogo conserva `servicio` y `tarifa_servicio` (una tarifa por servicio y tamaño).
- **Capacidad(sede, fecha)** = trabajadores que están en la sede a cada hora según sus tramos del día de la semana,
  sin contar los ausentes en esa fecha. Es el número de mascotas que se atienden a la vez. Un trabajador puede tener varios tramos el mismo día
  (mañana en una sede, tarde en otra) sin cruzarse; un tramo sin horas es todo el horario de la sede. **Hay relevo** (15/12/2026): una cita puede
  empezar con un trabajador y terminar con otro.
- Una franja `[inicio, inicio + duración)` está disponible si, en cada intervalo de 30 min, las citas activas de la sede son menos que la capacidad.
  Citas activas = todas excepto `CANCELADA` y `NO_ASISTIO`.
- **Concurrencia:** al reservar o reprogramar se toma `pg_advisory_xact_lock(sede, fecha)`, se vuelve a contar y, si está llena, responde 409 `FRANJA_NO_DISPONIBLE`.
  Ya no se usa `EXCLUDE` por groomer.
- `cita.sede_id` es obligatorio. `cita.groomer_id` es opcional y se llena al pasar a `EN_ATENCION`.
- Mascota con `noAdmitir`: no se agenda en línea (422 `MASCOTA_NO_ADMITIDA`, solo para el cliente).
- **Carnet de vacunación (quitado el 15/12/2026):** ya no se sube la foto del carnet, no se guarda la fecha de vacunación y nada impide agendar por fechas vencidas. La fecha de vencimiento de la desparasitación se conserva solo como dato **opcional** de la mascota (V6).
- **Recogida tardía:** el negocio puede aplicar multas por recoger tarde a la mascota (decisión tomada; el valor y la mecánica no están definidos).
- Cancelar o reprogramar un cliente exige la anticipación `ANTICIPACION_CANCELAR_H`; fuera de plazo (422 `FUERA_DE_PLAZO_CANCELACION`) se le indica escribir por WhatsApp.
- **Retraso de un trabajador («Voy tarde», 17/12/2026):** el trabajador (o un ADMIN por cualquiera) indica hoy a qué hora llega a su turno. Se guarda como `ausencia` con `es_retraso`,
  del inicio del turno a la llegada, así la web deja de ofrecer ese rato. `ProyeccionRetraso` simula la jornada y dice qué citas se corren y cuánto (el retraso se arrastra hasta que un hueco
  o un compañero lo absorben); se avisa con `RETRASO` sin esperar al cron. No hay tiempo de traslado entre sedes: se descartó porque es muy variable.
- **Con un retraso avisado** (`cita.retraso_min`, también el de HU-14) el cliente puede reprogramar o cancelar sin `ANTICIPACION_CANCELAR_H`, hasta la hora de la cita más el retraso. Reprogramar lo borra.
- Ley 1581 de 2012: el registro exige aceptar la política (REQ-19). Las alertas internas (`agresiva`, `noAdmitir`, `propietarioComplicado`, observaciones)
  **nunca** se envían al rol `CLIENTE` (DTO distintos por rol).

### Valores del negocio definidos

| Dato | Valor | Dónde |
| --- | --- | --- |
| Anticipación mínima para reservar en línea (13/12/2026) | 30 min: el cliente puede tomar hoy una franja que empiece al menos 30 min después de ahora. El personal no tiene mínimo | `parametro.ANTICIPACION_MINIMA_MIN` (V3) |
| Días visibles al agendar (13/12/2026) | 14, hoy incluido (solo para el cliente) | `parametro.DIAS_VISIBLES` (V3) |

### Valores del negocio pendientes (no inventar)

Van en `parametro`, `tarifa_servicio` y `horario_sede` **sin valor por defecto**. Preguntar antes de fijar uno.

| Dato | Dónde |
| --- | --- |
| Duración y precio del tamaño mediano; lista de precios | `tarifa_servicio` |
| Horario y días de atención de cada sede | `horario_sede` |
| Tolerancia de llegada | `parametro.TOLERANCIA_LLEGADA_MIN` |
| Plazo de recogida | `parametro.PLAZO_RECOGIDA_MIN` |
| Anticipación para cancelar | `parametro.ANTICIPACION_CANCELAR_H` |
| Anticipación del recordatorio (HU-9 menciona 24 h) | `parametro.ANTICIPACION_RECORDATORIO_H` |
| Multas por recogida tardía | sin diseño todavía |

Mientras falte un parámetro obligatorio, la API responde 422 `PARAMETRO_PENDIENTE` y el panel de administración lo marca "Pendiente".
Criterio del Sprint 3: la falta de un parámetro **no bloquea** los cambios de estado de la cita; solo impide redactar el aviso que lo usa (queda `FALLIDA` con
"Falta definir «X» en Configuración." y se puede reintentar o enviar por `wa.me`). Sin `ANTICIPACION_CANCELAR_H`, el cliente no puede cancelar ni
reprogramar en línea (422) y se le pide escribir por WhatsApp; el personal sí puede. Sin `TOLERANCIA_LLEGADA_MIN` la agenda no marca llegadas tarde.

## 4. Modelo de datos (PostgreSQL 17, Flyway)

Convenciones: tablas y columnas en `snake_case` y singular; PK `id BIGINT GENERATED ALWAYS AS IDENTITY`; fechas con hora `TIMESTAMPTZ`
(zona `America/Bogota`); enumeraciones como `VARCHAR` + `CHECK`; `creado_en` y `actualizado_en` en todas las tablas; FK con `ON DELETE RESTRICT`;
borrado lógico en mascotas y servicios. **Nunca editar una migración ya aplicada.**

```mermaid
erDiagram
  usuario ||--o| cliente : "cuenta de"
  usuario ||--o| groomer : "perfil de"
  usuario ||--o{ token_recuperacion : "solicita"
  cliente ||--|{ mascota : "tiene"
  mascota ||--o{ cita : "recibe"
  sede ||--o{ horario_sede : "atiende"
  sede ||--o{ asignacion_trabajador : "recibe"
  groomer ||--o{ asignacion_trabajador : "se asigna"
  groomer ||--o{ ausencia : "falta"
  sede ||--o{ cita : "agenda"
  groomer |o--o{ cita : "atiende"
  cita ||--|{ cita_servicio : "incluye"
  servicio ||--o{ cita_servicio : "se presta en"
  servicio ||--|{ tarifa_servicio : "se cobra según tamaño"
  mascota ||--o{ observacion : "acumula"
  cita ||--o{ observacion : "origina"
  cita ||--o{ notificacion : "genera"
  plantilla_mensaje ||--o{ notificacion : "usa"
  mascota ||--o{ cambio_alerta : "registra"
  cliente ||--o{ cambio_alerta : "registra"
```

| Tabla | Campos clave |
| --- | --- |
| `usuario` | email (único, `lower`), password_hash (BCrypt), rol (`CLIENTE`/`GROOMER`/`ADMIN`), activo |
| `cliente` | usuario_id (nulo si lo registró un groomer), nombre, telefono (E.164 `+57…`, único), direccion, propietario_complicado, autoriza_datos_en, version_politica, acepta_whatsapp |
| `mascota` | cliente_id, nombre, raza, tamano, fecha_nacimiento, foto_ruta, desparasitacion_vence (opcional), temperamento (opcional: TRANQUILO, JUGUETON, TIMIDO o REACTIVO; migración V7; el groomer lo ve con emoji), notas (las escribe el dueño: alergias y otros cuidados), agresiva, no_admitir, activa |
| `groomer` | usuario_id (único; rol `GROOMER` o `ADMIN`), nombre, activo |
| `sede` | nombre, direccion, activa |
| `horario_sede` | sede_id, dia_semana (1 = lunes … 7 = domingo), hora_apertura, hora_cierre; sin fila = la sede no atiende ese día |
| `asignacion_trabajador` | un tramo: groomer_id, dia_semana, sede_id, hora_inicio y hora_fin (ambas nulas = todo el horario de la sede; V8). Varios por día sin cruzarse (lo valida el servicio); solo a sedes que atienden ese día y dentro de su horario |
| `ausencia` | groomer_id, fecha_desde, fecha_hasta, hora_inicio y hora_fin (nulas = días completos; si vienen, aplican a cada día del rango; V9), es_retraso (llegada tarde; V14). Varias sin cruzarse, máximo un año cada una. Reduce la capacidad solo en esas fechas y horas |
| `servicio` | nombre (único), descripcion, activo |
| `tarifa_servicio` | servicio_id, tamano, duracion_min (> 0), valor (COP); `UNIQUE (servicio_id, tamano)` |
| `cita` | codigo (`PS-7K3M`, único, para dictar en el check-in), mascota_id, sede_id, groomer_id (opcional), creada_por, canal (`EN_LINEA`/`WHATSAPP`/`LOCAL`), estado, inicio, fin, indicaciones (≤ 1000), hora_estimada_recogida, hora_llegada, hora_lista, hora_entrega, valor_total, motivo_cancelacion, retraso_min (minutos avisados al cliente; V14), version (bloqueo optimista) |
| `cita_servicio` | cita_id, servicio_id, duracion_min y valor congelados al reservar |
| `observacion` | mascota_id, cita_id (opcional), autor_id, texto (solo personal) |
| `cambio_alerta` | mascota_id o cliente_id, alerta (`AGRESIVA`/`NO_ADMITIR` de la mascota, `PROPIETARIO_COMPLICADO` del cliente), activa, autor_id, creado_en (HU-18: fecha y autor; solo personal) |
| `plantilla_mensaje` | tipo (`CONFIRMACION`, `RECORDATORIO`, `MASCOTA_LISTA`, `SEGUNDO_AVISO`, `ADELANTAR_CITA`, `RETRASO`), nombre_meta, idioma, texto con `{{n}}`, estado_meta (`BORRADOR`/`EN_REVISION`/`VIGENTE`/`RECHAZADA`) |
| `notificacion` | cita_id, plantilla_id, tipo, canal (`WHATSAPP`/`EMAIL`/`MANUAL`), destino, estado (`PROGRAMADA`/`ENVIADA`/`ENTREGADA`/`LEIDA`/`FALLIDA`/`CANCELADA`), programada_para, enviada_en, proveedor_msg_id (único), intentos (≤ 3), error, cita_origen_id y retraso_min (HU-14) |
| `parametro` | clave (PK), valor (**nulo = pendiente**), tipo (`ENTERO`/`BOOLEANO`/`TEXTO`), editable, descripcion; incluye `ZONA_HORARIA = America/Bogota` (no editable), `ANTICIPACION_MINIMA_MIN = 30` y `DIAS_VISIBLES = 14` |
| `token_recuperacion` | usuario_id, token_hash (SHA-256, único), expira_en (+30 min), usado_en |

Índices: `cita (sede_id, inicio)`, `cita (mascota_id, inicio DESC)`, `cita (estado) WHERE estado = 'LISTA_PARA_RECOGER'`,
`notificacion (estado, programada_para) WHERE estado = 'PROGRAMADA'`, `cliente (telefono)`, `mascota (lower(nombre))`.

Migraciones previstas: **V1** usuario, cliente, mascota, servicio, tarifa_servicio, token_recuperacion (S1) · **V2** sede, horario_sede,
groomer, asignacion_trabajador, ausencia, cita, cita_servicio (S2) · **V3** observacion, plantilla_mensaje, notificacion, parametro (S3) · **V4** cambio_alerta, plantilla `RETRASO`, columnas de HU-14 en notificacion e índices de reportes (S4).
V1 a V4 ya están escritas (V2 incluye `cita` y `cita_servicio` para HU-5; V3 siembra las cinco plantillas en `BORRADOR` con un texto de partida que el ADMIN ajusta y registra en Meta). Todas las tablas llevan `ENABLE ROW LEVEL SECURITY` sin políticas, para cerrar la API REST pública de Supabase: hacer lo mismo en V2 a V4.

## 5. Estados de la cita

```mermaid
stateDiagram-v2
  [*] --> CONFIRMADA
  CONFIRMADA --> CONFIRMADA : reprogramar
  CONFIRMADA --> RECIBIDA : check-in
  RECIBIDA --> EN_ATENCION : inicia (se asigna groomer)
  EN_ATENCION --> LISTA_PARA_RECOGER : servicio terminado
  LISTA_PARA_RECOGER --> ENTREGADA : entrega
  CONFIRMADA --> CANCELADA : cancelar
  CONFIRMADA --> NO_ASISTIO : no llega
```

Otra combinación responde 409 `TRANSICION_INVALIDA`. Al pasar a `LISTA_PARA_RECOGER` se guarda `hora_lista`, se envía `MASCOTA_LISTA`
y se programa `SEGUNDO_AVISO` (una sola vez); `ENTREGADA` lo cancela. `CANCELADA` y `NO_ASISTIO` liberan la franja y permiten avisar
a otros clientes del día (`ADELANTAR_CITA`, HU-14). Si la atención va tarde, el personal avisa el retraso en minutos (5 a 240) a los siguientes (`RETRASO`).

## 6. API REST (`/api/v1`, JSON `camelCase`, Bearer JWT)

Errores en `ProblemDetail` (RFC 9457) con `codigo` estable: `VALIDACION` 400, `NO_AUTENTICADO` 401, `SIN_PERMISO` 403, `NO_ENCONTRADO` 404 (también para recursos ajenos),
`FRANJA_NO_DISPONIBLE` y `TRANSICION_INVALIDA` 409, `FUERA_DE_PLAZO_CANCELACION`, `MASCOTA_NO_ADMITIDA`, `PARAMETRO_PENDIENTE` 422, `ERROR_INTERNO` 500.
Límites de uso (15/12/2026): 10 mascotas activas y fotos de 3 mascotas por cliente (422 `LIMITE_ALCANZADO`, `petspa.limites-cliente.*`; eliminar una mascota borra su foto y libera el cupo); por usuario, 10 subidas de foto por hora y 60 lecturas por minuto (solo CLIENTE) con 429 `DEMASIADOS_INTENTOS` (`LimiteFotosFiltro`, `petspa.limite-uso.*`). `GET /mascotas/{id}/foto` lleva ETag y responde 304. Sprint 2 agregó `SEDE_DUPLICADA` y `SEDE_NO_ATIENDE` 409 (asignar a una sede el día u hora en que no atiende, o cerrar o recortar un día dejando tramos por fuera). Sprint 1 agregó `CREDENCIALES_INVALIDAS` 401, `TOKEN_INVALIDO` 400, `CORREO_YA_REGISTRADO`, `TELEFONO_YA_REGISTRADO`, `SERVICIO_DUPLICADO` y `CONFLICTO` 409, `ARCHIVO_MUY_GRANDE` 413 y `DEMASIADOS_INTENTOS` 429; los de `VALIDACION` traen `errores: [{campo, mensaje}]`.
Fechas ISO-8601 con desfase; dinero con 2 decimales en COP; paginación `?page=&size=&sort=`; cambios de estado con `POST /citas/{id}/transiciones`.

| Módulo (sprint) | Endpoints |
| --- | --- |
| auth (S1) | `POST /auth/registro` (exige `aceptaPolitica`), `/auth/login`, `/auth/recuperar` (siempre 204), `/auth/restablecer`, `/auth/cerrar-sesion` (204; anula el token de ese dispositivo), `GET /auth/yo` |
| clientes y mascotas (S1, S4) | `/clientes?q=`, `/clientes/yo`, `/clientes/{id}`, `/mascotas`, `/mascotas/{id}`, `GET/PUT /mascotas/{id}/foto` (≤ 5 MB, campo `archivo`), `PATCH /mascotas/{id}/alertas` (`agresiva`, `noAdmitir`; lo que no venga no cambia), `PATCH /clientes/{id}/alertas` (`propietarioComplicado`), `GET /mascotas/{id}/historial` (HU-10: citas no confirmadas de la más reciente a la más antigua, observaciones y cambios de alerta), `POST /mascotas/{id}/observaciones` (`texto`, `citaId` opcional de una cita ya en atención o después). Solo personal |
| servicios (S1) | `GET /servicios` (público), `POST/PUT /servicios`, `PATCH /servicios/{id}/estado` |
| agenda (S2, HU-4 hecha) | `GET /sedes` (con sesión; `?incluirInactivas=true` solo ADMIN), `POST/PUT /sedes`, `PATCH /sedes/{id}/estado`, `PUT /sedes/{id}/horarios` (los días que no vengan quedan cerrados), `GET /groomers` (personal; el correo solo al ADMIN), `POST /groomers` (ADMIN: crea la cuenta GROOMER con contraseña inicial o reutiliza la de un ADMIN), `PATCH /groomers/{id}/estado`, `GET /asignaciones`, `PUT /groomers/{id}/asignaciones` (semana completa del trabajador, un elemento por tramo con `horaInicio` y `horaFin` opcionales; día ausente = descansa), `PUT /asignaciones` (`diasSemana`, `tramos` con `sedeId`, horas opcionales y `groomerIds`; reemplaza esos días de todos los trabajadores activos, todo o nada; es el que usa la pantalla), `GET /ausencias?desde=&hasta=`, `POST /ausencias` (`groomerId`, `desde`, `hasta`, `horaInicio`, `horaFin`; solo los dos primeros obligatorios), `DELETE /ausencias/{id}`. Retrasos de hoy (personal; el GROOMER solo los suyos): `GET /retrasos/turnos`, `GET /retrasos/afectadas?groomerId=&sedeId=&llegada=`, `POST /retrasos` (`groomerId`, `sedeId`, `llegada`, `citaIds`; reemplaza el que haya en ese turno), `DELETE /retrasos/{id}` (ya llegó) |
| disponibilidad y citas (S2, S3) | `GET /disponibilidad?mascotaId=&servicioIds=&sedeId=&fecha=` (sin `fecha`: días con cupo; con `fecha`: horas de inicio libres; franjas cada 30 min desde la apertura), `POST /citas` (el personal envía `canal` WHATSAPP o LOCAL), `GET /citas` (cliente: las suyas; personal: `?desde=&hasta=&sedeId=`, máximo 62 días), `GET /citas/{id}`, `PATCH /citas/{id}/indicaciones` (HU-16; el cliente solo antes de la cita), `GET /citas/{id}/disponibilidad?sedeId=&fecha=` (HU-7: excluye la propia cita), `POST /citas/{id}/reprogramar`, `/cancelar` (HU-7), `GET /agenda?fecha=&sedeId=` (HU-8; sin sede, la del trabajador ese día), `GET /citas/buscar?q=&fecha=` (código, mascota, cliente o teléfono), `GET /citas/{id}/ficha` y `POST /citas/{id}/transiciones` (HU-17; ADMIN puede indicar `groomerId` al iniciar), `GET /citas/sin-cupo?desde=&hasta=` (confirmadas futuras sin trabajadores suficientes, p. ej. por una ausencia; la ausencia se registra igual y el panel las muestra), `GET /citas/pendientes-recoger?sedeId=` (HU-13: minutos de espera, `venceEn` y `plazoVencido`, nulos sin `PLAZO_RECOGIDA_MIN`), `GET /citas/{id}/clientes-a-avisar?tipo=ADELANTAR_CITA\|RETRASO` y `POST /citas/{id}/avisar-agendados` (`tipo`, `citaIds`, `retrasoMin`; HU-14: confirmadas posteriores del mismo día y sede) |
| notificaciones y configuración (S3) | `GET /citas/{id}/notificaciones`, `POST /notificaciones/{id}/reintentar`, `GET /notificaciones/{id}/enlace-manual`, `GET/PUT /parametros` (PUT solo ADMIN), `GET /condiciones` (tolerancia, plazo de recogida y anticipación para cancelar, para el cliente), `GET /plantillas`, `PUT /plantillas/{tipo}`, `GET /notificaciones/canal` (ADMIN) |
| reportes (S4) | `GET /reportes/citas?desde=&hasta=&sedeId=&formato=csv` (ADMIN; fechas inclusive, máximo 366 días; sin `formato`, JSON). Totales, por estado, por sede y por trabajador. Ingresos estimados = valor de las citas `ENTREGADA`; por realizar = citas en curso |
| integraciones (sin JWT) | `GET/POST /webhooks/whatsapp` (verify token y firma `X-Hub-Signature-256`), `POST /internal/tareas/ejecutar` (`X-Cron-Token`), `GET /actuator/health` |

Seguridad: CORS solo al dominio del frontend de cada ambiente; 5 intentos por minuto por IP en login y recuperar (Bucket4j); JSON ≤ 64 KB e imágenes ≤ 6 MB.

## 7. Notificaciones y WhatsApp

Interfaz `CanalMensajeria` con tres implementaciones: `CLOUD_API` (Meta), `MANUAL` (enlace `wa.me` con texto prellenado) y `LOG` (staging y pruebas).
Por ahora se usa el **número de prueba de Meta**. Patrón *outbox*: se escribe en `notificacion` y un cron externo llama cada 5 min a
`POST /internal/tareas/ejecutar`. Cada plantilla se registra en Meta (REQ-27) y su estado se ve en el panel de administración.

Implementado en el Sprint 3 (HU-9, HU-12, HU-15): `CitaEvento` (reservada, reprogramada, cancelada, no asistió, lista, entregada) programa o cancela
filas en `notificacion` dentro de la misma transacción. Confirmación al reservar; recordatorio `ANTICIPACION_RECORDATORIO_H` antes; `MASCOTA_LISTA` al
marcar lista y `SEGUNDO_AVISO` a los `PLAZO_RECOGIDA_MIN`. El cron toma lotes con `FOR UPDATE SKIP LOCKED`, hace hasta 3 intentos (espera 5 min ×
intento) y, si falla WhatsApp o el cliente no acepta WhatsApp, usa el correo de la cuenta. El webhook actualiza enviada/entregada/leída/fallida.
Credenciales solo en variables de entorno (`WHATSAPP_CANAL`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`,
`WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_API_VERSION`, `CRON_TOKEN`); el panel solo muestra el estado de la conexión.

## 8. Código y comandos

- Backend `backend/`: Java 21, Spring Boot 4.2, Maven, paquete `co.petspa`, módulos `auth`, `clientes`, `servicios`, `agenda`, `citas`, `notificaciones`,
  `configuracion`, `reportes`, `compartido`, cada uno con `web`, `servicio`, `dominio`, `repositorio`. Sprint 1 implementó `auth`, `clientes`, `servicios` y `compartido`; Sprint 2 implementó `agenda` (HU-4) y `citas` (HU-5, HU-6, HU-16); Sprint 3 agrega estados, reprogramación, cancelación, agenda del día y ficha (`citas`), `configuracion` (parámetros) y `notificaciones` (plantillas, outbox, WhatsApp y webhook). Sprint 4 agrega historial, observaciones y registro de alertas (HU-10, HU-18), pendientes de recoger (HU-13), avisos a clientes agendados (HU-14, `notificaciones`), alerta de carnet en las fichas (HU-19) y `reportes` (HU-11).
- Frontend `frontend/`: React 19, TypeScript, Vite, Tailwind 4, React Router, TanStack Query, React Hook Form + Zod; lint con oxlint. Carpetas `api`, `components`, `features/{auth,clientes,mascotas,citas,agenda,admin}`, `lib`, `routes`.
- Local: `docker compose up -d` (PostgreSQL :5432 y Mailpit :8025). Backend: `cd backend && ./mvnw verify` / `./mvnw spring-boot:run`. Frontend: `cd frontend && npm run lint && npm run typecheck && npm test && npm run build`.
- Git: solo dos ramas, `main` producción (único entorno desplegado) y `develop` rama de trabajo. No se crean ramas `feature/*`: commit directo en `develop` y merge a `main` con CI en verde; commits convencionales en español con el código de la HU.

## 9. Infraestructura y decisión de hosting (11/12/2026)

Actual: Render (API en Docker y SPA estática) + Supabase (PostgreSQL y Storage) + cron-job.org + Brevo + GitHub Actions. Guía: [guia-despliegue-supabase-render.md](guia-despliegue-supabase-render.md).

AWS evaluado como alternativa gratuita de largo plazo y **descartado como base** (datos de 2026 de fuentes de terceros y páginas de AWS; verificar en la página oficial antes de decidir):

- Desde julio de 2025 una cuenta nueva usa el **plan gratuito: 6 meses o hasta agotar unos USD 200 en créditos**. Al vencer, la cuenta se cierra
  y los datos se conservan 90 días, salvo que se pase al plan de pago. Con el go-live en marzo de 2027, el plan vencería hacia junio de 2027.
- Lo gratuito de forma permanente (Lambda, DynamoDB, SQS, SNS, CloudWatch básico) no cubre un Spring Boot con PostgreSQL sin reescribir la capa de datos.
- **Amplify Hosting** (1000 minutos de build, 5 GB almacenados y 15 GB servidos al mes) sirve solo para el frontend estático; la página oficial de capa gratuita lo describe como gratis 12 meses.
  Excedentes: USD 0,023 por GB almacenado, USD 0,15 por GB servido y USD 0,01 por minuto de build.
- Conclusión: mantener Render + Supabase para el MVP. Si se quiere sacar el frontend de Render, evaluar un hosting estático gratuito sin vencimiento (sin investigar aún).
