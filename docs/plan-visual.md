# Plan del cambio visual del frontend

**Estado: completo (14/12/2026). Se conserva solo como registro de decisiones y notas.**

Creado el 14/12/2026. Lo trabajaron varias sesiones de Claude, una tarea a la vez. **Cada sesión lee este archivo completo
antes de empezar y actualiza la tabla de tareas al tomar y al terminar una.**

Objetivo: que la app se vea cuidada y propia del negocio **sin cambiar el comportamiento**. No cambian la lógica, los textos,
los nombres accesibles, las rutas ni los datos que ve cada rol.

## Punto de partida

- Los estilos ya están centralizados. Los colores y la fuente están en `frontend/src/index.css` (`@theme`: `primario` #0f766e,
  `acento` #f97316 e Inter), y los componentes compartidos en `frontend/src/components/ui.tsx`: `Boton`, `BotonEnlace`, `Campo`,
  `CampoLargo`, `Seleccion`, `Casilla`, `Aviso`, `Chip`, `Tarjeta`, `Encabezado`, `Cargando` y `FalloCarga`.
- La estructura está en `frontend/src/routes/Estructura.tsx` (barra inferior en el celular y menú lateral en PC) y
  `features/auth/MarcoAuth.tsx`. Los íconos son emojis.
- Las pantallas con más estilos propios son `Agendar.tsx` (55 `className`), `FichaRecepcion.tsx` (51), `Sedes.tsx` (41) y
  `DetalleCita.tsx` (25). `Agendar.tsx` y `Reprogramar.tsx` repiten el mismo selector de sede, día y hora (`opcion(...)` con `aria-pressed`).
- Los estados de cita se muestran con `Chip` y `ESTADOS_CITA` (`lib/formato.ts`), y cada pantalla elige el tono por su cuenta.
- Guía visual vigente: Notion › Diseño UI/UX (404497a730c381d89d19eeff67a921ab). Prototipo: `docs/prototipo/prototipo-petspa.html`.
- `docs/logo.png` es el logo real del negocio (magenta, morado y café). La guía de Notion aún dice «logo pendiente».

## Reglas para todas las tareas

1. **Sin cambios de comportamiento.** Las pruebas existentes deben pasar **sin modificarlas**. Si una prueba se rompe, el problema
   suele ser un nombre accesible o un texto que cambió: corregir el componente, no la prueba. Solo se toca una prueba si cambia la
   estructura sin cambiar lo que ve el usuario, y se explica en el commit.
2. No tocar `src/api/`, `src/lib/` (salvo lo que diga la tarea), hooks ni validaciones Zod.
3. Usar los tokens de `index.css` (`bg-primario`, `text-tinta-suave`, etc.). **No escribir colores hex sueltos** en las pantallas.
4. Mobile-first: revisar a 360 px y a ≥ 1024 px. Objetivos táctiles de 44 px como mínimo, contraste AA y foco visible con teclado.
5. Íconos: `lucide-react`, siempre con `aria-hidden="true"` y acompañados de texto (o de `aria-label` si el botón es solo ícono).
6. Todo debe ser gratuito. No agregar librerías de componentes (MUI, shadcn, etc.). Si una tarea necesita otra dependencia, preguntar.
7. Ley 1581: el rediseño no cambia qué datos ve el CLIENTE. Las alertas internas siguen fuera de sus pantallas.
8. Redacción en español; no usar «aprobación» ni sus variantes.
9. Si se necesita un componente compartido nuevo durante la fase 2, **no editar `ui.tsx`**: anotarlo en «Solicitudes a la base»
   (abajo) y resolverlo de forma local en la pantalla. Una tarea de la fase 1 o la V-30 lo sube a la base después.

## Cómo trabajan varias sesiones

- **Orden:** fase 0 → fase 1 (en orden, una sesión a la vez: todo depende de la base) → fase 2 (tareas independientes, en paralelo)
  → fase 3.
- **Tomar una tarea:** elegir una tarea en `Libre` cuyas dependencias estén en `Hecha`, cambiar su estado a `En curso (dd/mm)` en
  la tabla y guardar el archivo **antes** de editar código. Si dos sesiones comparten la carpeta, lo ven al instante.
- **Archivos:** cada tarea es dueña de los archivos de su columna «Archivos». No editar archivos de otra tarea. Si hace falta,
  anotarlo en «Solicitudes a la base» o en «Notas entre sesiones».
- **Commits en `develop`** (no se crean ramas): agregar **solo los archivos propios** con su ruta (`git add frontend/src/features/citas/...`),
  nunca `git add -A` ni `git add .`, porque otra sesión puede tener cambios a medias en la misma carpeta. Formato:
  `feat(ui): V-23 asistente de agendar con pasos y selector de franja`. Incluir en el mismo commit el cambio de estado de la tabla.
- **Verificar antes del commit:** `cd frontend && npm run lint && npm run typecheck && npm test && npm run build`. Si falla por un
  archivo de otra tarea en curso, esperar o avisar en «Notas entre sesiones»; no arreglar el archivo ajeno.
- **Mensaje para abrir una sesión a mano:** «Lee docs/plan-visual.md y toma la siguiente tarea libre cuyas dependencias estén
  hechas (o: toma la V-2x). Sigue el protocolo del plan y al terminar dame un resumen corto».
- **Terminar:** estado `Hecha (hash corto)`, capturas «después» de las pantallas de la tarea (ver V-01) y una línea en
  «Notas entre sesiones» si se decidió algo que afecte a otras tareas.

## Fase 0: decisiones y herramientas

| ID | Tarea | Archivos | Depende de | Estado |
| --- | --- | --- | --- | --- |
| V-00 | Decisiones de estilo con el dueño (sección «Decisiones») | este archivo | — | Hecha (14/12) |
| V-01 | Capturas automáticas: Playwright como devDependency y `npm run capturas`, que recorre las rutas de cada rol a 360 px y 1280 px con la API simulada (`page.route` y datos de ejemplo en `frontend/e2e/datos/`). Salida en `frontend/capturas/<antes|despues>/` (agregar a `.gitignore`). Sacar las capturas «antes» | `frontend/e2e/**`, `package.json`, `.gitignore`, `playwright.config.ts` | — | Hecha (f9008d7) |

## Fase 1: base (en orden, una sesión a la vez)

| ID | Tarea | Archivos | Depende de | Estado |
| --- | --- | --- | --- | --- |
| V-10 | Tokens en `@theme`: escala del primario y del acento (50–900), superficies (fondo, tarjeta, borde), texto (`tinta`, `tinta-suave`), estados (éxito, alerta, error e info, con fondo y texto), radios, sombras y fuente de títulos si se decide. Comentar cada grupo. Revisar el contraste AA | `src/index.css` | V-00 | Hecha (e9d6278) |
| V-11 | Íconos: instalar `lucide-react`, cambiar los emojis del menú, la marca y el botón «volver». Logo según V-00 en `public/` y favicon | `package.json`, `Estructura.tsx`, `MarcoAuth.tsx`, `ui.tsx` (solo `Encabezado`), `public/`, `index.html` | V-10 | Hecha (7dc58fd) |
| V-12 | Componentes de `ui.tsx`: estados hover, activo y foco en `Boton` y en los campos; `Boton` con ícono y estado «guardando»; `Tarjeta` interactiva (enlace); `Aviso` con ícono; `Cargando` con esqueleto; **nuevos**: `EstadoVacio`, `EstadoCita` (estado → tono e ícono en un solo lugar; mover el tono desde las pantallas sale en la fase 2), `Opcion` (botón con `aria-pressed` para elegir sede, día, hora o mascota), `Pestanas` (Hoy / Mañana, Próximas / Pasadas), `Tabla` (envoltura con scroll horizontal) y `Pasos` (indicador «Paso 2 de 5»). Mantener las firmas actuales | `src/components/ui.tsx` (y archivos nuevos en `src/components/`) | V-10 | Hecha (7dc58fd) |
| V-13 | Estructura: encabezado con marca, nombre y rol del usuario, menú lateral con sección activa clara, barra inferior con ícono y texto, ancho de contenido según la pantalla (formularios angostos, agenda y tablas más anchas). `MarcoAuth` con fondo y marca | `Estructura.tsx`, `MarcoAuth.tsx` | V-11, V-12 | Hecha (3c8b3fc) |
| V-14 | Página de muestra `/muestra`, solo en desarrollo (`import.meta.env.DEV`), con todos los componentes y sus variantes. Agregarla a `npm run capturas` | `src/App.tsx` (solo la ruta), `src/routes/Muestra.tsx` | V-12 | Hecha (233c224) |

## Fase 2: pantallas (en paralelo)

Cada tarea pasa sus pantallas a los componentes de la base, ordena la jerarquía (título, dato principal, acciones) y quita los
estilos sueltos que ya cubre la base. Revisar contra los wireframes W1–W8 de Notion.

| ID | Tarea | Archivos (`src/features/…`) | Depende de | Estado |
| --- | --- | --- | --- | --- |
| V-20 | Ingreso, registro, recuperar, restablecer y política de datos (W1) | `auth/*` excepto `MarcoAuth.tsx` | V-13 | Hecha (8c8c4a3) |
| V-21 | Inicio del cliente (accesos rápidos, próxima cita) y Mi perfil | `clientes/Inicio.tsx`, `clientes/MiPerfil.tsx` | V-13 | Hecha (8c8c4a3) |
| V-22 | Mascotas: lista con foto, ficha, formulario, historial, carnet y observaciones (W2) | `mascotas/*` | V-13 | Hecha (ebbd12f) |
| V-23 | Asistente de agendar en 5 pasos con `Pasos` y `Opcion` (W3). Es la pantalla más importante para el cliente | `citas/Agendar.tsx` | V-13 | Hecha (3da13a8) |
| V-24 | Mis citas con `Pestanas` y `EstadoCita`, detalle y reprogramar (mismo selector que V-23) (W4) | `citas/MisCitas.tsx`, `citas/DetalleCita.tsx`, `citas/Reprogramar.tsx` | V-13 | Hecha (d31d821) |
| V-25 | Agenda del día: tarjetas por franja, una acción principal por tarjeta, alertas visibles; pendientes de recoger y aviso a agendados (W5, W7) | `agenda/AgendaDia.tsx`, `agenda/PendientesRecoger.tsx`, `agenda/AvisarAgendados.tsx` | V-13 | Hecha (913ae4a) |
| V-26 | Ficha de recepción: búsqueda, cabecera de la mascota con alertas, cita de hoy, historial (W6) | `agenda/FichaRecepcion.tsx` | V-13, V-22* | Hecha (555f03f) |
| V-27 | Clientes del personal: lista con búsqueda, ficha y formulario | `clientes/ListaClientes.tsx`, `clientes/FichaCliente.tsx`, `clientes/FormularioCliente.tsx` | V-13 | Hecha (659e81d) |
| V-28 | Admin: servicios y tarifas, sedes, horarios, asignación y ausencias (W8) | `admin/ListaServicios.tsx`, `admin/FormularioServicio.tsx`, `admin/Sedes.tsx`, `admin/FormularioSede.tsx` | V-13 | Hecha (be5ee48) |
| V-29 | Admin: configuración (parámetros «Pendiente» y plantillas) y reportes. Si se agregan gráficos, usar la skill `dataviz` | `admin/Configuracion.tsx`, `admin/Reportes.tsx` | V-13 | Hecha (ba929b5) |

\* `FichaRecepcion.tsx` y `FichaCliente.tsx` importan componentes de `mascotas/`. V-26 puede avanzar sin V-22, pero lo que use de
`mascotas/` se verá como lo deje V-22.

## Fase 3: cierre

| ID | Tarea | Archivos | Depende de | Estado |
| --- | --- | --- | --- | --- |
| V-30 | Revisión de conjunto: capturas «después» de todo, comparar con «antes», consistencia entre pantallas, contraste AA, teclado, 360 px. Atender las «Solicitudes a la base» y borrar estilos que quedaron duplicados | cualquiera, avisando en Notas | Fase 2 | Hecha (14/12) |
| V-31 | Documentación: actualizar la guía visual en Notion (paleta, tipografía, logo, componentes) con un cambio mínimo; actualizar CLAUDE.md si cambió la paleta; borrar este plan o dejarlo como registro; quitar el pendiente de `pendientes.md` | Notion, `CLAUDE.md`, `docs/` | V-30 | Hecha (14/12). Guía de Notion y CLAUDE.md al día; el plan se conserva como registro de decisiones |

## Decisiones (V-00, las toma el dueño)

| # | Pregunta | Opciones | Decisión |
| --- | --- | --- | --- |
| 1 | Paleta | a) Seguir la guía vigente (turquesa #0F766E y coral #F97316). b) Tomarla del logo del negocio (magenta, morado y café de `docs/logo.png`). c) Mixta | **b) Colores del logo, por ahora** (14/12/2026). Debe poder cambiarse con facilidad: ver «Cómo se cambia la paleta» |
| 2 | Logo | a) Usar `docs/logo.png`. b) Seguir con «PetSpa» y un ícono de huella | **a) Usar el logo** (14/12/2026): completo en el ingreso y la huella del corazón (recortada del logo) en el encabezado y el favicon |
| 3 | Fuentes | a) Solo Inter. b) Inter más una fuente para títulos | **b)** (14/12/2026, elegida por Claude a pedido del dueño): **Nunito** (`@fontsource-variable/nunito`) para títulos y marca, redondeada y amable como el logo; **Inter** para el texto y los formularios, por su legibilidad en pantallas pequeñas |
| 4 | Modo oscuro | Fuera de alcance salvo que se pida | Fuera de alcance |

### Cómo se cambia la paleta

- Los colores se definen **una sola vez** en el bloque `@theme` de `index.css`, con nombres por función y no por color:
  `primario` (magenta del logo), `secundario` (morado), `tierra` (café), `cielo` (celeste del fondo del logo), más `exito`,
  `alerta`, `error` e `info`, cada uno con su escala 50–900.
- Las pantallas y `ui.tsx` usan **solo** esos nombres (`bg-primario-600`, `text-secundario-800`). Nunca `pink-600`, `teal-700`
  ni hex sueltos. Un `grep` de `teal-\|pink-\|fuchsia-\|purple-` sobre `src/features` debe dar cero resultados al cerrar cada tarea.
- En `index.css` queda, comentado, el bloque alternativo con la paleta turquesa de la guía vigente. Cambiar de paleta es
  reemplazar un bloque por el otro.
- V-10 toma los tonos exactos del logo (muestreando los píxeles de `docs/logo.png`) y ajusta la escala para el contraste AA:
  el magenta puro con texto blanco queda justo en el límite, así que los botones usan un tono más oscuro (600–700).

## Solicitudes a la base

Componentes o tokens que hicieron falta en la fase 2. Formato: `- (V-2x) qué se necesita y dónde se resolvió de forma local`.

- ~~(V-14) CampoLargo sin requerido y Casilla sin error/ayuda~~ resuelto en 69daa35.
- ~~(V-14) Pestanas con rounded-[0.5rem]~~ resuelto en 69daa35 (rounded-lg).
- ~~(V-22) `Campo type="file"` sin estilo~~ resuelto en la base (`file:` en `ENTRADA`), se ve en `/muestra`.
- ~~(V-25) `Campo` con ícono~~ resuelto en V-30: `<Campo icono={Search} …>`; `AgendaDia` ya lo usa.
- ~~(V-26) `Avatar` con `Mascota` completa~~ resuelto en b0fffe4 (solo pide `id`, `nombre` y `tieneFoto`).

## Notas entre sesiones

- (V-01) Capturas: `cd frontend && npm run capturas` (salida en `capturas/despues/`; `CAPTURAS=antes` cambia la carpeta; `-- -g "ADMIN"` filtra por rol o pantalla), sin backend y con hora fija 15/12/2026 9:30; las «antes» (120) ya están en `frontend/capturas/antes/`, tomadas de `d66e2bb` sin los cambios de la fase 1.
- (V-10) Tokens en `index.css`: escalas 50–950 `primario` (magenta), `secundario` (morado), `tierra` (café), `cielo` (celeste),
  `exito`, `alerta`, `error`, `info`; superficies `fondo`, `superficie`, `borde`, `tinta`, `tinta-suave`; radios `rounded-control`,
  `rounded-tarjeta`, `rounded-pildora`; sombras `shadow-suave`, `shadow-elevada`; fuente `font-titulo` (Nunito, ya aplicada a h1–h3).
- (V-10) Botones con texto blanco: `bg-primario-600` y `hover:bg-primario-700`; el `primario-500` (magenta puro) no llega a AA con
  blanco. Avisos y chips de estado: fondo `-100`, borde `-200`, texto `-800`. `primario` y `acento` sin número son alias temporales (V-30).
- (V-11) Marca pequeña: `<Marca className="size-8 text-secundario-950" />` (`src/components/Marca.tsx`, decorativa, siempre con el
  texto «PetSpa» al lado; la insignia toma `currentColor`). Logo completo en `src/assets/logo.png` (importado en `MarcoAuth`).
  Íconos de lucide con `aria-hidden="true"` y `className="size-5"`. Emoji que queda: 🐶 en `agenda/FichaRecepcion.tsx:80`
  (foto vacía de la mascota, pasa a V-26): resuelto en V-26 con `Avatar`.
- (V-12) `Boton`/`BotonEnlace` aceptan `icono={Save}` (lucide) y `variante="fantasma"`; `Boton` acepta `cargando` (spinner, mismo texto).
  `Aviso` y `Chip` aceptan tono `info`; `Chip` también `marca`. Enlaces con forma de tarjeta: `TarjetaEnlace` en vez de `<Link><Tarjeta>`.
- (V-12) Estados de cita: `<EstadoCita estado={c.estado} />` reemplaza a `<Chip tono=...>{ESTADOS_CITA[c.estado]}</Chip>` (V-24, V-25,
  V-26, V-22 en `HistorialMascota`; borrar `TONO_ESTADO` de `AgendaDia`). Vacíos: `<EstadoVacio icono={Inbox} titulo="…" accion={…}>`.
- (V-12) Selector de sede, día y hora: `<Opcion seleccionada={x} onClick={…} className="text-left">` reemplaza al `button` con `opcion(x)`
  (V-23, V-24); el seleccionado ya no es magenta lleno sino borde y fondo `primario-50` con check. Pasos del asistente: `<Pasos actual={2} total={5} titulos={[…]} />`.
- (V-12) `Pestanas` es `role="group"` + botones con `aria-pressed` (no tablist), así las `section aria-label` siguen siendo regiones:
  `<Pestanas etiqueta="Día" opciones={[{ valor: 'hoy', texto: 'Hoy', cantidad: 3 }]} valor={v} onCambio={setV} />`. Tablas:
  `<Tabla titulo="Por estado"><thead>…</thead><tbody>…</tbody></Tabla>` (el título va en `caption`; quitar la `Tabla` local de `Reportes`).
- (V-14) Página de muestra en `src/routes/Muestra.tsx`, ruta `/muestra` solo con `npm run dev` (carga perezosa dentro de `import.meta.env.DEV`;
  verificado que no entra a `dist/`). Al agregar un componente o variante a `ui.tsx`, agregarlo también ahí. **Pendiente:** agregar `/muestra`
  a `npm run capturas` (lo hace el dueño; ojo: las capturas deben correr contra el servidor de desarrollo, no contra `vite preview`).
- (V-13) Ancho del contenido: `main` de `Estructura` es `max-w-5xl` (`p-4`, `md:p-8`, `pb-28` por la barra inferior). Convención para la fase 2:
  **formularios** (mascota, cliente, servicio, sede, perfil, indicaciones) dentro de un contenedor `max-w-xl`; **detalles y fichas** `max-w-3xl`;
  **agenda, listas, tablas y reportes** usan el ancho completo (`max-w-5xl`). El `max-w-*` lo pone cada pantalla en su raíz, no la estructura.
- (V-13) El encabezado muestra `usuario.nombre` (si viene) y el rol como «Cliente», «Groomer» o «Administrador». En el celular «Cerrar sesión»
  queda solo con ícono y el texto en `sr-only` (el nombre accesible no cambia). El menú activo usa `aria-[current=page]:` (lo pone `NavLink`):
  en md+ fondo `primario-50`, texto `primario-700` y barra a la izquierda; en el celular rayita arriba y el ícono en una píldora `primario-50`.
- (V-13) `MarcoAuth`: degradado `cielo-100 → fondo` con un patrón de huellas en SVG (clases `fill-*-200/30`, sin hex), logo con marco
  redondeado y la tarjeta con `p-6! shadow-elevada!` (el `!` hace falta porque `Tarjeta` ya trae `p-4 shadow-suave` y Tailwind no garantiza
  el orden entre clases del mismo tipo). El h1 de `MarcoAuth` ahora es `font-titulo text-2xl font-extrabold text-secundario-950`.
- (V-13) Visto en capturas: en `admin/Sedes.tsx` a 360 px los trabajadores parten el nombre y el correo letra a letra (fila flex sin `min-w-0`/`break-words`); ~~lo resuelve V-28~~ resuelto en V-28.
- (V-22) Componentes de `mascotas/` que usan otras pantallas (mismas firmas): `Avatar` (foto redonda con marco; sin foto, `PawPrint` sobre `cielo-100`; el tamaño va en `className`, p. ej. `size-20 sm:size-24`), `DatosBasicos` (chips de alerta con ícono), `ListaMascotas` (`TarjetaEnlace` con chevron, 2 columnas desde `lg`: la usa `FichaCliente`), `NuevaObservacion` (botón con ícono y `cargando`) e `ImagenMascota` (esqueleto `bg-borde`). V-26 puede reutilizar `Avatar` en vez del 🐶 de `FichaRecepcion`. `AlertasInternas` se tiñe de `error` cuando hay alguna alerta activa.
- (V-28) Para conservar un nombre accesible con «+» (`+ Sede`, `+ Servicio`, `+ Trabajador`) junto al ícono `Plus`: `<BotonEnlace icono={Plus}><span className="sr-only">+ </span>Sede</BotonEnlace>`. En celdas de `Tabla` las clases de la base (`uppercase`, `p-4` de `Tarjeta`) ganan a las locales: usar `normal-case!`, `p-0!`. Ojo: `Campo` pasa `className` al `input` y reemplaza su estilo; no se le puede poner `className`.
- (V-23) Selector de sede, día y hora en `Agendar.tsx` (V-24 lo replica en `Reprogramar.tsx`; su `opcion(...)` es local, no importa nada de Agendar):
  cada grupo es un `fieldset` con `legend` `mb-2 font-titulo text-lg font-bold text-tinta` (las capturas buscan el `fieldset` por el texto de la `legend`).
  Sedes: `<div className="grid gap-2 sm:grid-cols-2">` con `<Opcion className="text-left">` y la dirección en `text-tinta-suave`. Días:
  `grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4`; horas: `grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 md:grid-cols-4`. Días y horas
  usan en `Opcion` la clase `relative justify-center px-2 text-center tabular-nums [&>svg]:absolute [&>svg]:top-1 [&>svg]:right-1 [&>svg]:size-3.5`
  (el check va a la esquina; si no, «mié, 16 de dic» seleccionado se parte en dos líneas a 360 px). Textos vacíos en `p.text-sm.text-tinta-suave`,
  errores en `Aviso tono="error"`. Navegación al final del paso, no fija: `grid grid-cols-[auto_1fr] gap-3 sm:flex sm:justify-between` con
  `border-t border-borde pt-4` dentro de la tarjeta; «Atrás» `variante="secundario" icono={ArrowLeft}` y la principal a la derecha
  (`Continuar` con `ArrowRight` después del texto como hijo con `aria-hidden`; confirmar con `icono={Check}` y `cargando`, el texto sigue cambiando a «Agendando…»).
  Raíz: `mx-auto grid w-full max-w-2xl gap-4` (asistente: `max-w-2xl` para que días y horas quepan en 4 columnas).
- (V-23) El indicador `<ol aria-label="Pasos">` con `aria-current="step"` se cambió por `<Pasos>` («Paso 3 de 5: Sede, día y hora», texto visible); ninguna prueba lo usaba.
  Resumen de confirmación: `Tarjeta p-0!` con un `dl` por filas (ícono, `dt`, `dd`) y el total en una franja `bg-primario-50`; las condiciones de
  puntualidad pasaron de filas del `dl` a un `Aviso tono="info"`. Las filas con casilla o radio (servicios, canal del personal) imitan a `Opcion` con
  `has-checked:`; si se repite en otra pantalla, candidata a la base (V-30).
- (V-25) `Alertas` (exportada desde `agenda/AgendaDia.tsx`, la usa `FichaRecepcion`, V-26) ahora pinta cada alerta como píldora `text-xs sm:text-sm` con ícono (Ban, TriangleAlert, MessageCircleWarning, Syringe, Pill, Clock, MessageSquareOff); misma firma y `ul aria-label="Alertas"`. `AvisarAgendados` (también en la ficha) ya es una `Tarjeta` completa con título e ícono: V-26 no necesita envolverla. Tarjeta de cita de la agenda: `TarjetaEnlace` con rejilla por áreas (hora | datos | estado; en el celular hora y estado arriba); las canceladas y no asistidas con `bg-fondo! opacity-70` y hora tachada.
- (V-27) `Inicial` (exportada desde `clientes/ListaClientes.tsx`, la usa `FichaCliente`): círculo `secundario-100` con la inicial del nombre, decorativo, tamaño en `className`; mismo estilo que los trabajadores de `Sedes` (V-28). Candidata a la base junto con `Avatar` de mascotas (V-30). La búsqueda lleva el ícono `Search` en el botón «Buscar», no dentro del campo: `Campo` no admite clases ni ícono (posible solicitud a la base). En la ficha del cliente las acciones «Agendar cita» y «Editar» pasaron del `Encabezado` a la cabecera de la tarjeta para que el título no se parta a 360 px; secciones de formulario con `fieldset` + `legend float-left w-full` (la leyenda flotada no corta el `border-t`).
- (V-29) La `Tabla` local de `Reportes` ya no existe: usa la `Tabla` de la base (`TablaSimple` local solo arma `thead`/`tbody`). Ojo en `Campo` lado a lado: si solo uno tiene `ayuda`, la rejilla estira el otro `input`; poner `items-start` en la rejilla (pasaba en las plantillas). Sin gráficos en reportes (las tablas ya dan el desglose; fila de KPI según la skill `dataviz`).
- (V-24) Mis citas queda sin `Pestanas` (no tenía ese comportamiento): secciones «Próximas» y «Anteriores» con tarjetas `TarjetaEnlace` e insignia de calendario (mes, día y semana con `Intl` local en zona del negocio; la fecha completa va en `sr-only`). Detalle: resumen `Tarjeta p-0!` con el mismo `Dato` (copia local) y franja de total que la confirmación de V-23. `Dato` ya está repetido en `Agendar` y `DetalleCita`: candidato a la base (V-30). Las tarjetas «Indicaciones» y «¿Necesitas cambiarla?» usan título `font-titulo text-lg` con ícono; los textos de plazo son `Aviso` (info; alerta si está fuera de plazo).
- (V-20) Las capturas `PUBLICO muestra` fallan a propósito: `/muestra` enseña `FalloCarga` y la prueba lo detecta como fallo de carga (ajuste para quien agregue `/muestra` a las capturas). Enlaces secundarios de las pantallas de ingreso: constante local `ENLACE` (min-h-11, `primario-700`, subrayado `primario-300`) repetida en los 4 formularios; candidata a la base (V-30).
- (V-30) Componentes que subieron a la base (`ui.tsx`, todos en `/muestra`): `Campo icono={…}`; `Tarjeta`/`TarjetaEnlace` con `relleno={false}`, `tono` (`normal`, `marca`, `error`, `apagada`) y `elevada` (ya no se usan `p-0!`, `shadow-elevada!` ni `bg-fondo!`); `Enlace` (enlaces secundarios del ingreso); `IconoCaja`, `TituloSeccion`, `Dato` (fila de resumen), `DatoFicha` (dato de ficha con ícono en cuadro) e `Inicial`. Se borraron las copias locales y los alias `primario`/`acento` sin número de `index.css`. Queda un único `!` a propósito: `normal-case! tracking-normal!` en las cabeceras de trabajadores de `Sedes` (la `Tabla` pone `uppercase` con un selector de descendiente, más específico). La fila con casilla o radio de `Agendar` (`has-checked:`) sigue local porque no se repite. `npm run capturas` ya incluye `/muestra` (opción `conFallo`); las 122 capturas «después» completas están en `frontend/capturas/despues/`.
