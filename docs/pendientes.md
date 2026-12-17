# Pendientes y notas para próximas sesiones

Actualizado el 13/12/2026, al cerrar el Sprint 4. El contexto del dominio, el modelo de datos y la API están en
[contexto-proyecto.md](contexto-proyecto.md). Este archivo solo lista lo que falta y lo que no se deduce del código.
Al cerrar un pendiente, bórralo de aquí.

## Estado

- Los 4 sprints (19 HU, 81 pts) están implementados. Las migraciones V1 a V15 están escritas: **no editar las ya aplicadas**, los cambios van en V16. V10 cambió el texto de `MASCOTA_LISTA` (sin minutos, 2 variables) y la dejó en `BORRADOR`: hay que actualizarla en Meta.
- En Notion las HU están en «En pruebas», no en «Hecha (DoD)». Para pasarlas a Hecha falta lo de la sección «Verificar en producción».
- Go-live previsto: 13/03/2027.

## Git y despliegue

- Flujo: commit en `develop`, push, esperar el CI y el deploy de staging en verde y luego merge de `develop` a `main`.
- Staging (`develop`) y producción (`main`) se despliegan cada uno en su workspace de Render, con su proyecto de Supabase.
  URL vigentes (Render agrega sufijo): staging `petspa-api-staging-rw3f` / `petspa-web-staging-bn23`; producción `petspa-api-34pf` / `petspa-web-vcww`.
  Si se recrea un servicio, el sufijo cambia y hay que actualizar `CORS_ORIGINS`, `FRONTEND_URL` y `VITE_API_URL` (Render y yaml).
- **Causa del fallo de staging del 14/12/2026 («SSL error: Remote host terminated the handshake»):** no eran las credenciales.
  En Render gratis el JVM tiene ≈ 0,1 CPU y el primer handshake TLS en frío es tan lento que el pooler de Supabase corta la conexión.
  Reproducido en local con `docker run --cpus=0.1` sobre `eclipse-temurin:21-jre-alpine`: con 1 CPU conecta, con 0,1 falla y a partir del tercer intento
  en el mismo JVM conecta. Ajustes de JVM (`TieredStopAtLevel`, TLS 1.2, `namedGroups`) no ayudaron. Arreglo en `application-prod.yml`:
  `hikari.initialization-fail-timeout: 0`, `connection-timeout: 60000` y `flyway.connect-retries`. Si vuelve a pasar, descartar primero esto
  (el log DEBUG de Hikari, `LOGGING_LEVEL_COM_ZAXXER_HIKARI=DEBUG`, muestra el host JDBC real, por ejemplo `aws-2-us-east-1`, no solo `aws-0`/`aws-1`).
- cron-job.org: «The response was larger than the allowed limit» se atribuye a que la API estaba dormida y Render respondió con su página HTML (hipótesis: ambas APIs responden bien con 159 bytes al probarlas despiertas).
  Esa llamada la despierta; el endpoint real responde ≈ 160 bytes.
- `.gitignore` tiene un cambio del usuario sin commit (agrega `.env.example`). No incluirlo en commits ajenos y nunca commitear `.env.example`.

## Verificar en producción

- **CP-18 (HU-14):** enviar `ADELANTAR_CITA` y `RETRASO` al número de prueba de Meta. Las pruebas automáticas usan el canal LOG.
- **Plantillas en Meta (REQ-27):** desde Configuración, el ADMIN revisa el texto y registra en Meta las plantillas en `BORRADOR`.
  Con `CLOUD_API` solo salen las que están `VIGENTE`.
  - `RETRASO` es nueva (V4) y su texto es un borrador. Variables: {{1}} mascota, {{2}} sede, {{3}} hora de la cita y {{4}} minutos de retraso.
    La V14 le agrega las opciones del cliente (reprogramar o cancelar sin el plazo), solo si seguía en `BORRADOR` con el texto original. Si ya estaba en Meta, cambiar el texto a mano y registrarla de nuevo.
  - En `ADELANTAR_CITA`, {{4}} es ahora la hora de la franja que quedó libre, no la de la cita del destinatario.
- La V4 se aplica sola al desplegar (Flyway).

## Seguridad (revisión del 17/12/2026)

Qué hay, para no deshacerlo sin querer:

- **Sesiones revocables (V13):** el JWT lleva `ver` = `usuario.sesion_version` y `SesionVigente` comprueba en cada petición que la cuenta siga activa, con el mismo rol y versión.
  Cambiar la contraseña o desactivar la cuenta cierra las sesiones al instante. Al desplegar la V13 todos deben ingresar otra vez, una sola vez.
- **Duración y cierre de sesión (V15):** 30 días para CLIENTE y 12 horas para GROOMER y ADMIN (`petspa.jwt.validez-*`). La sesión se guarda en `localStorage` para que la app instalada no pida ingresar cada vez.
  «Cerrar sesión» llama a `POST /auth/cerrar-sesion`, que guarda el `jti` del token en `sesion_cerrada`: anula solo ese dispositivo. Sin internet el token se borra del dispositivo, pero no se anula en el servidor.
  Al desplegar la V15 todos deben ingresar otra vez, una sola vez. No se usa refresh token en cookie porque la web y la API están en sitios distintos (`onrender.com`) y Safari bloquearía la cookie; reconsiderarlo si hay dominio propio.
- **Límites:** por IP y ruta (5/min y 30/h) en login, registro, recuperar y restablecer; 60 contraseñas erradas por hora y por correo (`LimiteCuenta`). Viven en memoria: se reinician con la API.
  Los filtros comparan la ruta con `PathPatternRequestMatcher`, nunca con `getRequestURI()`, que llega sin decodificar y permitía evitar el límite con `%xx`.
- **Contraseñas:** se rechazan las muy comunes y las repetitivas (`CifradorPassword`).
- **Base de datos:** RLS en todas las tablas sin políticas, y la V13 quita a `anon`, `authenticated` y `service_role` todos los permisos sobre `public`. Las tablas nuevas deben activar RLS en su migración.
- **Storage:** al arrancar se comprueba que el bucket sea privado (`VerificacionBucket`; buscar «Bucket de las fotos» en el log).
- **Frontend:** CSP y demás cabeceras en `render.yaml` y `render-staging.yaml`. **Si cambia la URL de la API hay que cambiarla también en `connect-src`** o el sitio no podrá llamarla.
- **`/v3/api-docs` y Swagger** solo responden con `SWAGGER_ENABLED=true` (staging).
- **El repositorio es público:** también lo son los artifacts del respaldo; solo los protege `BACKUP_PASSPHRASE`. La contraseña de `scripts/datos-prueba/sembrar.sql` es conocida: cambiarla antes de sembrar en staging.

Por hacer a mano en los paneles:

- [ ] GitHub: confirmar que `BACKUP_PASSPHRASE` es aleatoria y de 20 caracteres o más; activar Dependabot alerts y Secret scanning; verificación en dos pasos en GitHub, Render, Supabase y Brevo.
- [ ] Supabase (ambos proyectos): desactivar la Data API y el registro de usuarios de Supabase Auth (no se usan).
- [ ] Supabase staging no tiene ningún bucket: crear `petspa-privado` (guía, 1.4) si se van a probar fotos allí.
- [ ] Render producción: borrar `ADMIN_EMAIL` y `ADMIN_PASSWORD` si el administrador ya existe. Confirmar que las cabeceras nuevas se aplicaron al sincronizar el Blueprint.
- [ ] Decidir si el registro debe verificar el correo. Hoy cualquiera puede registrarse con un correo ajeno.

## Aplicación instalable (PWA, 17/12/2026)

- `vite-plugin-pwa` (en `vite.config.ts`) genera el manifest y el service worker al construir. En `npm run dev` no hay service worker: para probarlo, `npm run build && npm run preview`.
- El service worker guarda solo las pantallas. **No agregar `runtimeCaching` para la API:** sus respuestas llevan datos personales y alertas internas (Ley 1581).
- Componentes: `InstalarApp` (invitación; en Ayuda siempre), `SinConexion` y `VersionNueva` (la actualización la pide la persona, para no borrar un formulario a medias).
- Nombre bajo el ícono: `VITE_NOMBRE_CORTO`. Íconos: `frontend/public/icono-*.png` y `apple-touch-icon.png`, dibujados a partir de `favicon.svg`; si cambia la marca hay que volver a generarlos.
- **La app instalada queda atada a la URL:** si cambia el sufijo de Render, todos deben reinstalarla. Definir la URL antes de promoverla.
- Las cabeceras se guardan con la página: un cambio de CSP en `render.yaml` llega a los dispositivos cuando también cambia `index.html` (cualquier cambio del código del frontend lo hace).
- [ ] Probar en staging con un Android y un iPhone reales: instalar, cerrar y volver a abrir, cerrar sesión y actualizar de versión.
- [ ] `npm audit` marca 4 avisos moderados en `glob` y `minimatch` (dependencias de `workbox-build`). Solo se usan al construir, no llegan al navegador. Actualizar el plugin cuando haya arreglo.
- Siguiente paso posible: notificaciones push (Web Push con VAPID, canal nuevo en el outbox). En iPhone solo funcionan con la app instalada (iOS 16.4 o superior).

## Valores del negocio sin definir (no inventarlos: preguntar)

Mientras falten, el sistema sigue funcionando con las limitaciones que se indican.

Valores iniciales (migración V5, 14/12/2026, editables en Configuración): recogida 30 min, tolerancia 30 min, cancelar con 2 h, recordatorio 1 h antes. Quedan por confirmar con el negocio.

| Dato | Dónde | Efecto mientras falta |
| --- | --- | --- |
| Duración y precio del tamaño mediano; lista de precios | `tarifa_servicio` | No se cotiza ni se agenda ese tamaño |
| Horario y días de cada sede | `horario_sede` | La sede no ofrece franjas |
| Multas por recogida tardía | sin diseño | Decisión tomada; no hay valor ni mecánica |

## Ayuda, términos y tamaños (16/12/2026)

- Páginas públicas `/ayuda` y `/terminos`. Correo de contacto: `CORREO_CONTACTO` en `frontend/src/config.ts` (pantallas) y `petspa.negocio.correo-contacto` (variable `CORREO_CONTACTO`, pie de los correos). La política de datos va en la versión 0.2.
- **Términos v0.1: los redactó Claude; el dueño debe revisarlos.** Los plazos salen de `GET /condiciones` (ahora pública). Reglas nuevas: solo perros, sin gatos ni mascotas bravas; si el tamaño no coincide se cobra la tarifa del tamaño real; pulgas, garrapatas o nudos severos se consultan antes de seguir; no se responde por condiciones previas no informadas.
- La aceptación de los términos en el registro es obligatoria pero **no se guarda** (la de la política sí, con su versión). Si se quiere prueba de aceptación, hace falta una migración.
- **Cobro por tamaño real:** el sistema no recalcula el valor de una cita ya agendada. Hoy el personal corrige el tamaño en la ficha de la mascota y cobra la diferencia aparte.
- **V11 (cinco tamaños):** las mascotas y tarifas existentes conservan su tamaño; `MINI` y `GIGANTE` empiezan sin tarifa (precio por confirmar: el ADMIN las define en Servicios). Revisar las mascotas ya registradas: un «pequeño» antiguo puede ser ahora «mini», y un «grande», «gigante».

## Decisiones del Sprint 4 que el dueño debe confirmar

Las tomó Claude al implementar. Si alguna cambia, ajustar el código y [contexto-proyecto.md](contexto-proyecto.md).

1. (Quitado el 15/12/2026: el carnet y la fecha de vacunación ya no existen; migración V6.)
2. Reporte (HU-11): los «ingresos estimados» son la suma de `valor_total` de las citas `ENTREGADA`, no pagos (no hay módulo de pagos).
   «Por realizar» son las citas `CONFIRMADA`, `RECIBIDA`, `EN_ATENCION` y `LISTA_PARA_RECOGER`.
3. El aviso de retraso (HU-14) admite de 5 a 240 minutos. Es una validación técnica, no un valor del negocio.
4. Los avisos de HU-14 salen con el cron (hasta 5 min de espera), no en el acto. Los de «Voy tarde» sí salen en el acto (`EnvioInmediato`).
5. El historial (HU-10) no muestra las citas aún `CONFIRMADA`, y las observaciones de una cita solo se aceptan si su atención ya empezó.

## Notas para trabajar en este repo

- **Entorno Windows:** no hay Python. Para ediciones por consola usar `perl -0pi -e` o `sed`, o las herramientas Edit y Write.
- **Pruebas del backend:** necesitan Docker Desktop encendido (Testcontainers). `./mvnw -o verify` tarda unos minutos.
  Para correr una clase: `./mvnw -o -q test -Dtest=NombreTest` y revisar `target/surefire-reports/`.
- **Pruebas del frontend:** si todas fallan con «failed to find the current suite», la terminal está en `c:\` (minúscula) y Vitest se carga dos veces.
  Entrar con `cd C:\Users\…\frontend` (mayúscula) y repetir. Comprobado el 17/12/2026; no era por correr a la vez `./mvnw verify`.
- **Escenario de pruebas del backend:** `EscenarioCitas` arma una sede de 08:00 a 12:00 con capacidad 1, un servicio de 60 min y una mascota
  pequeña, con la cita en `DIA` (hoy + 3). Los parámetros pendientes vuelven a NULL después de cada prueba.
- **Pruebas del frontend:** `simularApi` hace fallar la prueba ante cualquier petición no simulada. Si una pantalla agrega una consulta,
  hay que agregarla en sus pruebas (por ejemplo `GET /citas/pendientes-recoger` en `Agenda.test.tsx`). Las fechas se formatean como «1 de mar de 2020».
- **`RetrasoTrabajadorTest` usa la hora real** (la función solo aplica a hoy): entre las 20:00 y la 01:00 se omite.
- **Endpoints nuevos solo para el personal:** agregarlos al `requestMatchers(...).hasAnyRole(groomer, admin)` de `SeguridadConfig`.
  `/mascotas/**` y `/citas/**` están abiertos a cualquier usuario con sesión, así que sin esa línea los vería el cliente.
- **Notion:** al terminar una HU se pasa a «En pruebas». En su caso de prueba se ponen Resultado «Pasó», Fecha de ejecución, Ambiente «Local»
  y Automatizada, y en «Resultado esperado» se nombran las pruebas automáticas que lo cubren.

## Nombre y logo del negocio

- Nombre: `VITE_NOMBRE_NEGOCIO` (pantallas, en `render.yaml` y `render-staging.yaml`, servicio web) y `NOMBRE_NEGOCIO` (correos y avisos, servicio API). Sin valor se usa «PetSpa». Es variable de build: al cambiarla hay que volver a desplegar el frontend.
- Logo grande (pantallas de ingreso): reemplazar `frontend/src/assets/logo.png` conservando el nombre. Marca pequeña del encabezado: `frontend/src/components/Marca.tsx`; ícono de la pestaña: `frontend/public/favicon.svg`.
