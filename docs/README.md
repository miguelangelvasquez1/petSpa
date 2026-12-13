# Documentación de PetSpa

La fuente de verdad de la documentación es **Notion** (espacio del proyecto PetSpa). Este archivo solo es un índice.

| Documento | Fase | Notion |
| --- | --- | --- |
| Página principal del proyecto | – | https://app.notion.com/p/404497a730c381bd8cc5e066fbc463a0 |
| ERS v0.2 (requisitos REQ-1 a REQ-27) | 1. Requisitos | https://app.notion.com/p/404497a730c381108711d396d4ef656f |
| Matriz de trazabilidad | 2. Análisis | https://app.notion.com/p/404497a730c3812eb187ca18a02e4ebd |
| Modelos de análisis (dominio, estados, secuencia) | 2. Análisis | https://app.notion.com/p/42a497a730c381849773fd715c221f76 |
| Fase 3: Diseño | 3. Diseño | https://app.notion.com/p/404497a730c3817cb9daf80c03324cd1 |
| Arquitectura del sistema (C4) | 3. Diseño | https://app.notion.com/p/404497a730c3814883e9fdb27922ac45 |
| Decisiones de arquitectura (ADR) | 3. Diseño | https://app.notion.com/p/cd187776ba7248408d8aa7e14f48099b |
| Modelo de datos (MER y diccionario) | 3. Diseño | https://app.notion.com/p/404497a730c381c0a57fdadb9c64ffae |
| Diseño de la API | 3. Diseño | https://app.notion.com/p/404497a730c3819d8332f02559490f49 |
| Diseño UI/UX (wireframes) | 3. Diseño | https://app.notion.com/p/404497a730c381d89d19eeff67a921ab |
| Spike técnico: WhatsApp | 3. Diseño | https://app.notion.com/p/42a497a730c381209462db53b74ee179 |
| Metodología (Scrum, DoR, DoD) | 0. Planificación | https://app.notion.com/p/404497a730c3812091b3fa4d0777750e |

## Documentos en este repositorio

| Documento | Para qué |
| --- | --- |
| [contexto-proyecto.md](contexto-proyecto.md) | Dominio, modelo de datos, reglas, API y decisiones vigentes para sesiones de desarrollo |
| [guia-despliegue-supabase-render.md](guia-despliegue-supabase-render.md) | Configurar Supabase, Render, respaldos, cron, correo y WhatsApp (todo gratuito) |
| [prototipo/prototipo-petspa.html](prototipo/prototipo-petspa.html) | Prototipo navegable para la prueba de usabilidad (abrir en el navegador) |

## Contrato de la API

El contrato OpenAPI se genera desde el código: `GET /v3/api-docs` (Swagger UI en `/swagger-ui.html`).
Debe mantenerse alineado con la página "Diseño de la API" de Notion.
