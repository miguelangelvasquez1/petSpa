# Guía de despliegue gratuito: Supabase + Render

Esta guía deja listos los ambientes **staging** y **producción** de PetSpa usando solo planes gratuitos.
Ninguno de los servicios de esta guía pide tarjeta de crédito para su plan gratuito.

| Servicio | Para qué | Plan |
| --- | --- | --- |
| [Supabase](https://supabase.com) | PostgreSQL + almacenamiento de fotos de las mascotas | Free (2 proyectos activos) |
| [Render](https://render.com) | API Spring Boot (Docker) y frontend estático | Free (750 h/mes de instancia) |
| [cron-job.org](https://cron-job.org) | Llamar cada 5 min a la API (avisos programados) | Gratis |
| [Brevo](https://www.brevo.com) | Correo de recuperación de contraseña | Free (300 correos/día) |
| [GitHub Actions](https://github.com/features/actions) | CI y respaldo diario de la BD | Gratis |

> Decisiones relacionadas (Notion > Fase 3 > ADR): hosting gratuito, base de datos, tareas programadas,
> respaldos y correo. Los límites de los planes gratuitos cambian; revísalos en la página de precios
> de cada servicio antes del go-live.

**Orden recomendado:** 1) Supabase → 2) Render → 3) GitHub (secrets de respaldo) → 4) Brevo y
cron-job.org (pueden esperar al Sprint 3).

---

## 1. Supabase (base de datos y archivos)

### 1.1 Crear la cuenta y los proyectos

1. Entra a <https://supabase.com> → **Start your project** → inicia sesión con GitHub.
2. Crea una organización (plan **Free**).
3. Crea **dos proyectos** (el plan gratuito permite exactamente 2 activos):

   | Campo | Staging | Producción |
   | --- | --- | --- |
   | Name | `petspa-staging` | `petspa-prod` |
   | Database password | genera una fuerte y **guárdala** en tu gestor de contraseñas | otra distinta |
   | Region | **East US (Ohio)** | **East US (Ohio)** |

   Ohio es la misma región que usa Render en `render.yaml`, así la API y la BD quedan cerca.

### 1.2 Obtener los datos de conexión (importante: session pooler)

Render se conecta a internet solo por IPv4 y la conexión directa de Supabase es IPv6. Por eso hay que usar el
**Session pooler**, que es IPv4 y funciona con JDBC y Flyway.

1. En el proyecto: botón **Connect** (arriba) → pestaña **Connection string** → **Type: JDBC** →
   **Method: Session pooler** (puerto **5432**).
2. Anota los tres valores (ejemplo con datos ficticios):

   | Variable en Render | Valor |
   | --- | --- |
   | `DATABASE_URL` | `jdbc:postgresql://aws-0-us-east-2.pooler.supabase.com:5432/postgres?sslmode=require` |
   | `DATABASE_USERNAME` | `postgres.abcdefghijklmnop` (incluye el *project ref* después del punto) |
   | `DATABASE_PASSWORD` | la contraseña del paso 1.1 |

   Copia el host exacto que muestra Supabase; puede empezar por `aws-0-` o `aws-1-`.

> ❌ No uses el **Transaction pooler** (puerto 6543): rompe las sentencias preparadas de JDBC y las migraciones.
> ❌ No uses **Direct connection**: es IPv6 y Render no la alcanza (salvo el complemento IPv4, que es de pago).

### 1.3 Extensiones

No se necesita ninguna extensión adicional. El control de capacidad por sede (REQ-13) usa
`pg_advisory_xact_lock`, que viene incluido en PostgreSQL.

### 1.4 Almacenamiento de fotos de las mascotas

1. **Storage → New bucket** → nombre `petspa-privado` → **Public bucket: desactivado**. Abre **Additional configuration** y pon **Restrict file size** en 5 MB y **Allowed MIME types** en `image/jpeg, image/png, image/webp` (segundo tope por si falla la validación del backend) → Create.
2. **Project Settings → API Keys** → copia la **secret key** (`sb_secret_…`; en proyectos antiguos se llama
   `service_role`). Esta clave **solo** va en Render, nunca en el frontend ni en el repositorio.
3. Anota la **Project URL** (`https://abcdefghijklmnop.supabase.co`).

| Variable en Render | Valor |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_KEY` | secret key |
| `SUPABASE_BUCKET` | `petspa-privado` |

### 1.5 Cosas a tener en cuenta del plan gratuito

- **Pausa por inactividad:** un proyecto Free se pausa tras 7 días sin actividad. Producción no se pausa
  porque el cron de cada 5 min consulta la BD. **Staging sí puede pausarse**; se reactiva desde el
  dashboard con **Restore project** (tarda unos minutos y no se pierden datos).
- **Tamaño:** 500 MB de BD y 1 GB de archivos por proyecto. Con ≈ 25 citas/semana alcanza para años;
  las fotos se suben con un máximo de 5 MB.
- **Sin respaldos descargables en Free:** por eso existe el workflow de respaldo diario (sección 3).

---

## 2. Render (API y frontend)

### 2.1 Crear la cuenta y conectar GitHub

1. Entra a <https://render.com> → **Get Started** → **Sign up with GitHub**.
2. Autoriza a Render para el repositorio de PetSpa (puedes dar acceso solo a ese repositorio).

### 2.2 Desplegar con el Blueprint

Hay dos Blueprints, cada uno en su propio workspace de Render (plan Hobby, gratis), así cada entorno
tiene sus propias 750 h al mes:

| Archivo | Workspace | Servicios | Rama |
| --- | --- | --- | --- |
| [`render.yaml`](../render.yaml) | Producción | `petspa-api` (Docker), `petspa-web` (estático) | `main` |
| [`render-staging.yaml`](../render-staging.yaml) | Staging | `petspa-api-staging`, `petspa-web-staging` | `develop` |

Crea el segundo workspace desde el selector de workspace → **New Workspace** → Hobby.
Repite los pasos siguientes en cada workspace, indicando el archivo correspondiente.

1. **New → Blueprint** → selecciona el repositorio → en *Blueprint Path* escribe `render.yaml` (producción) o `render-staging.yaml` (staging).
2. Render pide las variables marcadas con `sync: false`. Llénalas con los valores de Supabase
   (sección 1). Las de WhatsApp, Brevo y Storage pueden quedar vacías hasta el sprint que las usa.
3. `JWT_SECRET`, `CRON_TOKEN` y `WHATSAPP_VERIFY_TOKEN` los genera Render automáticamente.
4. **Apply**. El primer build de la API tarda ≈ 5–8 min (descarga dependencias Maven).
5. Verifica:
   - `https://petspa-api-34pf.onrender.com/actuator/health` → `{"status":"UP"}`
   - `https://petspa-web-vcww.onrender.com` → la aplicación
   - Staging: `https://petspa-api-staging-rw3f.onrender.com/swagger-ui.html` (Swagger solo está activo en staging)

Render agrega un sufijo al nombre del servicio (`-34pf`, `-vcww`, `-rw3f`, `-bn23`). Tras crear el Blueprint hay que
copiar las URL reales a `CORS_ORIGINS`, `FRONTEND_URL` y `VITE_API_URL` (en Render y en el yaml), y la de la API también a `connect-src` en la cabecera Content-Security-Policy del yaml, y volver a desplegar.
URL vigentes: producción `petspa-api-34pf` y `petspa-web-vcww`; staging `petspa-api-staging-rw3f` y `petspa-web-staging-bn23`.

### 2.3 Variables que se agregaron en el Sprint 1

Render **no pide** las variables `sync: false` nuevas cuando el Blueprint ya existe: agrégalas a mano en
**Environment** de `petspa-api` (workspace de producción) y `petspa-api-staging` (workspace de staging).

| Variable | Para qué |
| --- | --- |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Crean el primer administrador si no existe ninguno. Bórralas después del primer arranque |
| `MAIL_FROM` | Dirección del remitente (*Sender* verificado en Brevo) que aparece en «De:». No es el login SMTP (`MAIL_USERNAME`) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET` | Almacenamiento de fotos de las mascotas (Supabase Storage, no un CDN). Sin ellas las imágenes van al disco de Render y **se pierden en cada despliegue**. En staging son opcionales |
| `FRONTEND_URL` | Enlaces de los correos (ya tiene valor en `render.yaml`) |
| `CABECERA_IP` | Cabecera con la IP real del cliente, para los límites de intentos por IP |

### 2.4 Despliegue continuo

- Cada *merge* a `develop` despliega staging; cada *merge* a `main` despliega producción.
- `buildFilter` evita reconstruir la API cuando solo cambia el frontend, y al revés.
- Si un build falla, Render mantiene la versión anterior en línea.

### 2.5 Cosas a tener en cuenta del plan gratuito

- **Se duerme a los 15 min sin tráfico** y tarda hasta ≈ 1 min en despertar. Producción se mantiene
  despierta con cron-job.org (sección 4). Staging se deja dormir.
- **750 horas de instancia al mes por workspace**, compartidas entre todos los servicios web gratuitos.
  Producción 24/7 usa ≈ 744 h en su workspace; staging tiene su propio workspace con sus 750 h, así que ya no compite con producción.
  Si se agotan las horas, los servicios se suspenden hasta el mes siguiente: revisa
  **Billing → Free usage** cada semana durante las pruebas.
- **512 MB de RAM:** el `Dockerfile` ya limita la JVM (`MaxRAMPercentage=75`, SerialGC).
- Los sitios estáticos no consumen esas horas.
- Disco efímero: nada se guarda en el contenedor; los archivos van a Supabase Storage.

---

## 3. GitHub: secrets para el respaldo diario (REQ-18)

El workflow [`backup.yml`](../.github/workflows/backup.yml) hace `pg_dump` diario de **producción**, lo cifra y
lo guarda 7 días como *artifact*. Mientras los secrets no existan, se omite sin fallar.

1. Repositorio → **Settings → Secrets and variables → Actions → New repository secret**:

   | Secret | Valor |
   | --- | --- |
   | `PROD_DB_URL` | `postgresql://postgres.abcdefghijklmnop:CONTRASEÑA@aws-0-us-east-2.pooler.supabase.com:5432/postgres?sslmode=require` (formato URI, **no** JDBC) |
   | `BACKUP_PASSPHRASE` | frase larga aleatoria (mínimo 20 caracteres: el repositorio es público y cualquiera puede bajar el respaldo cifrado); guárdala fuera de GitHub (sin ella no se puede restaurar) |

   Si la contraseña tiene caracteres especiales (`@`, `:`, `/`, `#`), escríbelos codificados (`%40`, `%3A`…).
2. **Actions → Respaldo diario BD → Run workflow** para probarlo una vez.

**Restaurar** (prueba obligatoria antes del go-live):

```bash
gpg --decrypt petspa-AAAA-MM-DD.dump.gpg > petspa.dump
docker compose up -d postgres
docker exec -i petspa-postgres pg_restore -U petspa -d petspa --no-owner --clean --if-exists < petspa.dump
```

---

## 4. cron-job.org (Sprint 3)

Procesa recordatorios y segundos avisos, y mantiene despierta la API de producción.

1. Crea una cuenta gratuita en <https://cron-job.org>.
2. **Create cronjob**:
   - URL: `https://petspa-api-34pf.onrender.com/api/v1/internal/tareas/ejecutar`
   - Schedule: **every 5 minutes**
   - Advanced → Request method: **POST**; Headers: `X-Cron-Token: <valor de CRON_TOKEN en Render>`
   - Timeout: 30 s (el primer llamado puede encontrar la API despertando)
   - Si cron-job.org dice «The response was larger than the allowed limit», lo más probable es que la API estuviera dormida y Render
     respondiera con su página HTML de «despertando» (pesada). Esa llamada ya la despierta y las siguientes, cada 5 min,
     reciben el JSON de ≈ 60 bytes. Si se repite siempre, revisa que la URL sea la de la **API** (no la del web),
     el método POST y el encabezado `X-Cron-Token`.
3. Activa las notificaciones por correo de fallos.

Hasta que el endpoint exista (Sprint 3), puedes crear el mismo cron con **GET** a `/actuator/health`
para mantener despierta la API.

---

## 5. Brevo: correo transaccional (Sprint 1)

1. Crea una cuenta gratuita en <https://www.brevo.com>.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender** con el correo del negocio y verifícalo.
3. **SMTP & API → SMTP → Generate a new SMTP key**.
4. En Render (`petspa-api`): `MAIL_HOST=smtp-relay.brevo.com`, `MAIL_PORT=587`,
   `MAIL_USERNAME` = el *login* SMTP que muestra Brevo, `MAIL_PASSWORD` = la clave SMTP y
   `MAIL_FROM` = el remitente verificado en el paso 2.

En local no hace falta: Mailpit (`docker compose up -d`) captura los correos en <http://localhost:8025>.

---

## 6. WhatsApp con el número de prueba de Meta (Sprint 2–3)

Decisión vigente: **número dedicado**, empezando con el **número de prueba gratuito de Meta**.
Detalle de costos y plantillas en Notion: *Spike técnico: WhatsApp*.

1. <https://developers.facebook.com> → **My Apps → Create app** → tipo **Business** → agrega el producto
   **WhatsApp**.
2. En **WhatsApp → API Setup**, Meta asigna un **número de prueba** y un *Phone number ID*.
   Agrega hasta **5 números destinatarios** (los tuyos y los de los participantes de las pruebas) y verifícalos con el código que llega.
3. El token temporal dura 24 h. Para staging crea un **System User** en Business Settings y genera un
   token permanente con el permiso `whatsapp_business_messaging`.
4. Variables en `petspa-api-staging`: `WHATSAPP_CANAL=CLOUD_API`, `WHATSAPP_TOKEN`,
   `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET` (App settings → Basic).
5. Webhook (Sprint 3): **WhatsApp → Configuration** → Callback URL
   `https://petspa-api-staging-rw3f.onrender.com/api/v1/webhooks/whatsapp` y Verify token = `WHATSAPP_VERIFY_TOKEN`.
   Suscribe el campo `messages`.

Enviar con el número de prueba no tiene costo. Al pasar al número dedicado real (antes del go-live) hay que
registrar ese número, agregar un método de pago en la cuenta de WhatsApp Business (≈ USD 0,30/mes estimado)
y registrar las 5 plantillas.

---

## 7. Checklist final

- [ ] 2 proyectos Supabase (staging y prod) en Ohio, con bucket privado `petspa-privado`
- [ ] Blueprint aplicado en Render; health de las 2 APIs en `UP`
- [ ] `CORS_ORIGINS` y `VITE_API_URL` coinciden con las URL reales
- [ ] Secrets `PROD_DB_URL` y `BACKUP_PASSPHRASE` en GitHub; respaldo manual ejecutado una vez
- [ ] Restauración de respaldo probada en local
- [ ] (Sprint 1) Brevo configurado y correo de recuperación recibido
- [ ] (Sprint 3) cron-job.org cada 5 min con `X-Cron-Token`
- [ ] (Sprint 3) Número de prueba de Meta enviando a los destinatarios verificados
- [ ] Data API y registro de Supabase Auth desactivados en los 2 proyectos (no se usan)
- [ ] Ningún secreto en el repositorio (`git grep -i "sb_secret\|password="` sin resultados)
