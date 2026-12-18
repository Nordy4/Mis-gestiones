# Mi Vida — guía para Claude

PWA personal (uso en Android, una mano, modo oscuro) organizada como un **hub de módulos**:
una tarjeta en el inicio por cada área de la vida. Módulos: **Gym**, **Deudas**, **Trabajo**, **Compras**,
**Gastos fijos**, **Rutas** y **Armario**.
Idioma de la UI y de los comentarios: **español**.

## Stack

- Vite 8 + React 19 + TypeScript 7 (`tsc -b` solo comprueba tipos, `noEmit`).
- Tailwind CSS 4 vía `@tailwindcss/vite`. Tokens de color en `src/index.css` (`@theme`):
  `bg`, `surface`, `surface-2`, `border`, `text`, `muted`, `accent`, `accent-strong`, `danger`.
  Usa siempre estos tokens (`bg-surface`, `text-muted`…) en vez de colores sueltos.
- **Estética "Panel de vida" (elegida por el usuario, sustituye a la antigua "Aurora" de cristal)**:
  fondo casi negro `#0b0b0f`, tarjetas sólidas (`surface` #14141b, borde fino) y el morado
  `accent` como único acento. Sobre el morado el texto va oscuro (`text-accent-ink`), no blanco
  (contraste). Fuentes empaquetadas con @fontsource (offline, sin tocar la CSP): Inter (`font-sans`)
  y Space Grotesk (`font-display`, títulos y cifras; utilidad `num` = Space Grotesk + tabular).
  Utilidades en `index.css`: `card` (tarjetas del Panel), `panel` (barra inferior flotante, `Sheet`,
  menús). Recharts necesita hex: `ProgressChart` repite los colores sólidos equivalentes.
- **Barra lateral** (`pages/AppShell.tsx` + `pages/ModuleNav.tsx`, elemento raíz del router): Panel,
  un enlace por módulo (orden del registry, con `useBadge` opcional), Ajustes y estado de la
  sincronización. Fija en escritorio (`lg`); en el móvil es un cajón que se abre tocando el **logo de
  la app** (`AppLogo`), arriba a la izquierda de la cabecera de toda `Screen` (`core/components/menu.ts`).
  No hay barra inferior de navegación (petición del usuario): la barra inferior de `Screen` solo
  existe si la pantalla pasa `footer` (acciones y pestañas del módulo).
- Saludo del Panel: "Buenos días/tardes/noches, **Nordy**" (petición del usuario; en Gym sigue Goyo).
- **Panel** (inicio, `HomeScreen`): una tarjeta por módulo (`ModuleDefinition.widget`, hecha con
  `core/components/WidgetCard`). Móvil: dos por fila, compactas (lo secundario con `hidden lg:…`);
  escritorio: rejilla `auto-fill` de 300 px, Trabajo ocupa dos columnas (`wide`).
- React Router 8 con **`createHashRouter`** (URLs `#/gym/...`). Así el mismo build sirve en
  Vercel, GitHub Pages o cualquier hosting estático sin reglas de redirección. `base: './'` en Vite.
- IndexedDB con Dexie 4 + `dexie-react-hooks` (`useLiveQuery`), sincronizado con Supabase
  (`@supabase/supabase-js`).
- PWA con `vite-plugin-pwa` (`registerType: 'autoUpdate'`, precache de todo → funciona offline).
- Iconos de UI: `lucide-react`. Gráficas: Recharts.

## Comandos

- `npm run dev` — servidor de desarrollo (con `--host`, accesible desde el móvil en la misma wifi).
- `npm run build` — comprueba tipos y genera `dist/` (incluye `sw.js` y `manifest.webmanifest`).
- `npm run preview` — sirve `dist/` (con `--host`). Es la forma de probar la PWA/offline en local.
- `npm run typecheck` — solo tipos.
- `npm run icons` — regenera los PNG de `public/icons` (PowerShell, Windows). Logo "Órbita"
  (arco morado con un punto, elegido por el usuario): el mismo dibujo en `public/favicon.svg` y en
  `scripts/generate-icons.ps1`; si cambias uno, cambia el otro.

En esta máquina Node y Git pueden no estar en el PATH de la shell de Claude. Refresca el PATH con:
`$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")`.
Git viene con GitHub Desktop: `C:\Users\Jordi\AppData\Local\GitHubDesktop\app-*\resources\app\git\cmd\git.exe`.
Push/fetch a GitHub funcionan desde aquí: `~/.gitconfig` usa GitHub CLI (`gh auth git-credential`,
cuenta Nordy4) como credencial para github.com. Haz push **solo cuando el usuario lo pida**.

## Arquitectura

```
src/
├─ main.tsx              registra el SW, abre la BD (initDatabase) y monta <App/>
├─ App.tsx               router: inicio, /ajustes y una rama por módulo (m.path → m.routes)
├─ index.css             Tailwind + tokens de tema + utilidades pb-safe / pt-safe
├─ core/                 lo compartido por todos los módulos (no conoce ningún módulo concreto)
│  ├─ types.ts           ModuleDefinition / ModuleData
│  ├─ db/db.ts           instancia Dexie única ('mi-vida') + tablas core_meta y core_sync_shadow
│  ├─ sync/              sincronización con Supabase (cliente, motor, middleware de cambios)
│  ├─ db/setup.ts        DB_VERSION, compone los esquemas de los módulos, ejecuta seeds una vez
│  ├─ components/        Screen, Button/IconButton, Sheet/ConfirmSheet, Field, EmptyState…
│  └─ lib/               ids, format, links (vista previa), shareTarget, moduleTasks (tick)
├─ pages/                pantallas del hub: HomeScreen, SettingsScreen, NotFoundScreen
└─ modules/
   ├─ registry.ts        array `modules` → tarjetas del inicio, rutas, tablas y backup
   └─ <id>/              un módulo = una carpeta autocontenida
      ├─ index.ts        export const <id>Module: ModuleDefinition
      ├─ routes.tsx      RouteObject[] relativas a la ruta del módulo
      ├─ screens/        pantallas (una por ruta)
      ├─ components/     componentes propios del módulo
      └─ data/           capa de datos del módulo (ver abajo)
```

### Capa de datos (regla clave)

Objetivo: poder migrar de IndexedDB a Supabase sin tocar las pantallas.

- `data/types.ts` — tipos de dominio. Ids `string` (UUID), fechas ISO, `createdAt`/`updatedAt` en todo.
- `data/schema.ts` — tablas Dexie del módulo. **Toda tabla lleva el prefijo `<id>_`** (setup.ts lo valida).
- `data/repository.ts` — interfaz del repositorio (contrato, sin Dexie).
- `data/dexieRepository.ts` — implementación con Dexie. Único sitio del módulo que importa `@/core/db/db`.
- `data/hooks.ts` — hooks de lectura reactiva (`useLiveQuery`) + exporta el repositorio activo.
- **Las pantallas y componentes solo importan de `data/hooks.ts` y `data/types.ts`.** Nunca Dexie.

Los repositorios siguen siendo Dexie: la nube la gestiona la capa de sincronización (abajo), así
que un módulo nuevo se sincroniza solo, sin código extra.

### Sincronización con Supabase (`src/core/sync/`)

- **Primero local**: la app lee y escribe solo en IndexedDB; `engine.ts` sincroniza en segundo plano
  (al abrir, 2 s después de cada cambio, al volver a la app o a la red y cada 5 min).
- Supabase: proyecto `qakodusxnrwkersrvgxt`, URL y clave *publishable* en `sync/client.ts`
  (públicas por diseño; nunca poner la secret/service_role). Esquema en `supabase/schema.sql`
  (se pega en el SQL Editor; es re-ejecutable). Una sola tabla genérica `sync_records`
  (`user_id, tbl, id, data jsonb, deleted, updated_at`) con RLS por usuario.
- Se sincronizan **todas las tablas de los módulos**; las `core_*` no. `changes.ts` es un middleware
  Dexie que avisa de cada escritura. `core_sync_shadow` guarda la huella (JSON con claves ordenadas,
  `stable.ts`) de lo último sincronizado: subir = registros cuya huella cambió + borrados (marca
  `deleted`); bajar = filas con `updated_at` posterior al cursor `sync:lastPull` (con 5 min de margen).
- Primera sincronización de un dispositivo: cuenta vacía → sube lo local; con datos → sustituyen a
  los locales. Conflictos: gana el último en subir (uso de una sola persona).
- Cuenta única del usuario (sin registro público: el usuario se crea en el panel de Supabase).
  UI en Ajustes (`pages/SyncSection.tsx`): iniciar/cerrar sesión, estado, "Sincronizar".
  Cerrar sesión deja los datos locales y borra el estado de sincronización.
- Plan gratuito: Supabase pausa el proyecto tras ~7 días sin uso. `.github/workflows/supabase-keepalive.yml`
  llama cada 3 días a la función `public.keepalive()` (solo devuelve `now()`). GitHub desactiva los
  workflows programados tras 60 días sin commits en el repo: si pasa, reactivarlo en la pestaña Actions.
- Al probar en el navegador del PC **no inicies sesión con la cuenta real** si la BD local tiene
  datos de prueba y la nube está vacía: se subirían.

### Base de datos

- Una sola BD Dexie `mi-vida`. `setup.ts` junta `coreSchema` + `schema` de cada módulo.
- **Si cambias cualquier `schema`, sube `DB_VERSION` en `src/core/db/setup.ts`.** Dexie migra solo
  las tablas e índices (solo se declara la última versión).
- Para transformar datos, el módulo implementa `data.upgrade(tx)`: setup.ts lo llama en **cada**
  subida de versión de una BD existente, así que debe ser **idempotente** (mirar la forma de los
  datos, no suponer la versión de origen). Gym lo hace con `normalizeGymData` (mismo código que al
  importar copias antiguas). No borres tablas antiguas con datos: déjalas marcadas como legado.
- Al probar migraciones en el navegador, crea la BD antigua desde una página sin la app cargada
  (p. ej. `/favicon.svg`): si la app está abierta, reabre la BD y estropea la prueba.
- Los `seed()` de los módulos se ejecutan una sola vez (marca `seeded:<id>` en `core_meta`).
- Borrado: preferimos **archivar** (`archivedAt`) para no perder historial.

### Copia de seguridad (`src/core/db/backup.ts`)

- Archivo `{ app: 'mi-vida', version, exportedAt, modules: { <id>: <exportData()> } }`.
- Exportar recorre los módulos con `data`; importar llama a `importData` de cada módulo presente en
  el archivo (sustituye sus datos) y marca `seeded:<id>`. Los módulos ausentes no se tocan.
- `importData` debe **validar antes de borrar** (ver `gym/data/backup.ts` → `parseGymExport`) y
  escribir todo en una transacción Dexie.
- Si cambias el formato exportado de un módulo de forma incompatible, sube `BACKUP_VERSION` y
  acepta también el formato antiguo en `importData`.
- UI en Ajustes: compartir (Web Share → Drive), descargar JSON, importar con confirmación.

### Módulo Gym (referencia)

- Pestañas inferiores (`GymTabs`): **Rutinas** (`/gym`) y **Calendario** (`/gym/calendario?dia=`).
  Otras rutas (`gym/paths.ts`): `/gym/rutina/:id`, `/gym/rutina/:id/entrenar` (cronómetro),
  `/gym/ejercicio/:id` (evolución del peso).
- Tablas: `gym_routines`, `gym_sections` (bloques con nombre libre), `gym_exercises` (por rutina;
  `sectionId` opcional; **pesos actuales** `weight` / `partnerWeight`), `gym_weight_log` (historial:
  una fila por ejercicio y día con el último valor de ese día), `gym_workouts` (entrenos
  cronometrados) y `gym_sets` (**legado**, ya no se usa ni se exporta).
- **Pesos**: se escriben a mano (sin botones +/−) en `WeightInput`: número grande subrayado con el
  color de la persona + "kg", se guarda al salir del campo o pulsar Enter. Cada cambio actualiza el
  ejercicio y apunta el día en `gym_weight_log` (`setWeights`). No hay registro serie a serie.
- **Fila de ejercicio** (diseño pedido por el usuario): nombre a la izquierda, peso mío y de la
  pareja a la derecha; debajo "● 45 kg · 13 nov" / "● sin registro" (último registro de cada uno,
  enlaza a la evolución) y papelera. Filas separadas por líneas, sin tarjetas. Tocar el nombre
  abre el formulario de edición.
- **Variantes** (p. ej. "Press banca" → "Con mancuernas"): son filas de `gym_exercises` con
  `parentId` = id del ejercicio principal (misma rutina y sección; sin índice ni cambio de esquema).
  Tienen todos los campos de un ejercicio y **su propio historial** en `gym_weight_log`.
  `listExercises` devuelve solo los principales; `listVariants` / `addVariant` / `variantCounts`
  las variantes. En la fila (`components/ExerciseRow`, diseño pedido por el usuario):
  - **Flecha junto al nombre** (solo si hay variantes): desplegable (`VariantMenu`, no un Sheet)
    justo debajo de la flecha con los nombres; tocar uno la elige (`selectVariant`). Se cierra al
    tocar fuera o con Escape; si no cabe a la derecha se alinea a la derecha de la flecha.
  - **Icono capas (Layers) junto a la papelera**: abre `VariantsSheet` para gestionar la lista
    (solo nombres): añadir (`addVariant(parentId, name)`: series/reps del principal, sin pesos),
    renombrar (`renameExercise`) y borrar.
  - **Los pesos de la variante se escriben solo en la fila de la rutina.** Borrar el ejercicio
    principal archiva también sus variantes.
  **Con variantes, el ejercicio por sí solo no es real**: no tiene pesos (ni en la fila ni en su
  formulario, `hideWeights`); la fila usa siempre una variante: la elegida (`selectedVariantId`)
  o, si no hay o se borró, la primera. Su nombre va en gris **debajo** del nombre del ejercicio. Si se borran todas las
  variantes, el ejercicio vuelve a mostrar sus pesos de antes.
- **Dos personas**: `Person = 'me' | 'partner'`. En la UI se llaman **Goyo** (me) y **Bebe** (partner): usar siempre `PERSON_LABEL`, nunca "Yo"/"Pareja" a mano. Colores: **morado
  `--color-me` #9d7bf5 (yo)** y **azul pastel `--color-partner` #8ccbf7 (pareja)**, elegidos por el
  usuario; `PERSON_COLOR` repite los valores para Recharts. Siempre con su nombre al lado
  (`PersonDot` + texto o `sr-only`), nunca solo color.
- **Entrenamiento = cronómetro** (`TimerScreen`): "Empezar" crea un workout con `startedAt`; el
  tiempo se calcula de las marcas guardadas (`lib/timer.ts` → `elapsedSeconds`), así que sigue
  contando con la app cerrada. Pausa con `pausedAt` + `pausedSeconds`. Solo un entreno activo a la
  vez (`finishedAt === null`). Al terminar guarda `durationSeconds` y abre el calendario en ese día.
  Se puede descartar. `ActiveWorkoutBanner` lo muestra en las pestañas.
- **Calendario** (`CalendarScreen`): mes con los días entrenados, total del mes, y detalle del día
  (rutina, hora de inicio, duración, borrar). Usa `useRoutineNames` para incluir rutinas borradas.
- Pantalla de rutina: en la cabecera, iconos añadir sección (FolderPlus) · renombrar · borrar
  rutina. Cada sección tiene iconos "+" (añadir ejercicio en esa sección) y lápiz (editar). Los ejercicios se reordenan dentro de su sección con Subir/Bajar en el formulario de edición (`moveExercise`, intercambia valores de `order` solo dentro del grupo). Solo si
  la rutina no tiene secciones aparece el botón "Añadir ejercicio" al final.
- Secciones: los ejercicios sin sección van arriba; luego cada sección por `order`
  (`lib/grouping.ts`). Borrar una sección deja sus ejercicios sin sección.
- Evolución (`ExerciseStatsScreen`): peso actual y récord por persona, gráfica del historial de
  pesos (una línea por persona) y tabla por día. Recharts se carga en diferido (`lazy`).
- Formatos antiguos (v1: `initialWeight`, series; v2: secciones, `partnerWeight` en series;
  entrenos sin cronómetro) se convierten en `data/normalize.ts` al migrar la BD y al importar.

### Módulo Deudas

- Rutas (`deudas/paths.ts`): `/deudas` (lista + total que me deben) y `/deudas/persona/:id`.
- Tablas: `deudas_debtors` (personas, se archivan con `archivedAt`) y `deudas_movements`
  (`type: 'debt' | 'payment'`, `amountCents`, `note`, `date`). **Dinero siempre en céntimos
  enteros**; formatear con `formatMoney(cents)` y leer con `parseMoneyToCents` (core/lib/format).
- Saldo de una persona = Σ deudas − Σ pagos (positivo = me debe; negativo = "le debes tú").
  La lista separa pendientes (de mayor a menor) y "Saldadas" (saldo 0).
- Persona: botones "Me debe" (añade deuda) y "Me paga" (pago); tocar un movimiento lo edita o borra.

### Módulo Trabajo (registro horario)

- Pestañas (`TrabajoTabs` sobre `core/components/BottomTabs`): **Fichar** (`/trabajo`) y
  **Calendario** (`/trabajo/calendario?dia=`).
- Tabla `trabajo_shifts`: `date` (día de la entrada), `startAt`, `endAt` (null = dentro),
  `breakMinutes` (comida), `note`. **Sin cronómetro**: horas = `endAt − startAt − breakMinutes`
  (`lib/time.ts` → `shiftMinutes`). Solo un tramo abierto a la vez.
- **Horario del usuario** (`lib/schedule.ts`): L–J 9:00–19:00 con 1 h de comida (9 h efectivas),
  V 9:00–15:00 sin comida (6 h); 42 h/semana. Al fichar, el primer tramo del día lleva la comida
  del horario y los siguientes 0. "Añadir horas" prerrellena entrada/salida/comida según el día.
  La comida se puede cambiar en cada registro (No / 30 min / 1 h / 1 h 30 min / 2 h). El total de hoy
  muestra "de 9 h".
- **Salida automática** (`lib/autoClose.ts`): una entrada sin salida en día laborable se cierra
  con la salida del horario (19:00 L–J, 15:00 V) a partir de las 22:00 de ese día, marcada
  `autoEnd: true` ("Salida automática" en ámbar en la lista; editar el registro la quita). No se
  toca si entraste después de esa hora ni en fin de semana. Lo lanza el `tick` del módulo
  (`ModuleData.tick`, `core/lib/moduleTasks.ts`: al abrir, al volver a la app y cada minuto):
  una PWA no ejecuta nada con la app cerrada, así que se aplica al abrirla.
- **Horas extra** (`lib/balance.ts`): saldo acumulado = Σ por día (trabajado − jornada). Solo
  cuentan días con registros (sin registro = vacaciones/festivo, no resta), ni futuros ni con un
  tramo abierto (no resta la jornada a media mañana). Fin de semana: jornada 0, todo suma. La
  tarjeta "Horas extra" (sustituye al total semanal) muestra el saldo total (morado si +, rojo
  si −) y el de esta semana. Se guarda en minutos y se muestra en **días + horas**
  (`formatBalance`: cada 9 h = 1 día, p. ej. "+2 d 3 h 30 min"; petición del usuario).
- Registros sin `breakMinutes` (anteriores a la v6 de la BD o copias antiguas) se completan con
  `data/normalize.ts` (migración `upgradeTrabajoData` y al importar). Si la salida es ≤ entrada se guarda al día siguiente (turno de noche) y cuenta
  en el día de entrada.
- Fichar: botón morado "Fichar entrada" / ámbar "Fichar salida" (variante `warning` de Button),
  total de hoy, horas extra y registros de hoy. "Añadir horas" y tocar un
  registro abren `ShiftSheet` (día, entrada, salida, nota, borrar).
- Calendario: `core/components/MonthCalendar` con las horas de cada día dentro de la celda,
  total del mes y detalle del día elegido (añadir/editar).

### Módulo Compras (productos guardados)

- Ruta `/compras`: lista (foto, nombre, tienda; tocar abre el enlace, lápiz edita/borra) y
  "Añadir enlace". Tabla `compras_products` (`url`, `title`, `imageUrl`, `site`).
- **Compartir desde Android**: `share_target` (GET `./?title=&text=&url=`) en el manifest
  (`vite.config.ts`). `core/lib/shareTarget.ts` (antes de montar el router, que por eso se crea
  dentro de `<App/>`) elige el módulo: el primero cuyo `shareTarget.accepts(shared)` lo acepte
  (Rutas: enlaces de Google Maps) o, si ninguno, el que tiene `shareTarget` sin `accepts`
  (Compras, destino por defecto). La pantalla abre `ProductSheet` prerrellenado. Muchas apps mandan el enlace dentro de `text`
  (`extractUrl`). Solo funciona con la PWA instalada.
- **Vista previa** (nombre, foto, tienda): Edge Function `supabase/functions/link-preview`
  (Open Graph; se despliega desde el panel de Supabase → Edge Functions → Via Editor; verifica JWT,
  así que solo con sesión). Cliente en `core/lib/links.ts` (`fetchLinkPreview`, devuelve null si
  no hay sesión/conexión o la tienda bloquea). Las fotos se enlazan desde la tienda (no se guardan).
  Lee primero el JSON-LD `Product` y luego Open Graph. **Muchas tiendas grandes (Zara, H&M, El Corte
  Inglés, Decathlon, PcComponentes) bloquean la lectura desde servidores** (403/429 o reto anti-bots
  Akamai; servicios como Microlink tampoco pasan): la función responde `blocked: true` y `ProductSheet`
  pone un nombre sacado del enlace (`titleFromUrl`, "…/bolso-solapa-p123.html" → "Bolso solapa") y un
  aviso con el motivo (sin sesión, sin conexión, tienda bloqueada). No intentar saltarse esos bloqueos.

### Módulo Gastos fijos

- Rutas (`gastos/paths.ts`): `/gastos` (lista por próximo cargo, totales al mes y al año; los
  anuales cuentan /12) y `/gastos/calendario` (enlace para Google Calendar).
- Tabla `gastos_expenses`: `name`, `amountCents`, `period: 'monthly' | 'yearly'`, `startDate`
  (fecha de un cargo: fija el día del mes o del año), `note`, `archivedAt` (borrar = archivar).
  `lib/period.ts` → `nextCharge` (día 29–31 en meses cortos = último día del mes), `monthlyCents`.
- **Google Calendar = suscripción iCal** (solo app → calendario): Edge Function
  `supabase/functions/calendar-feed` (**sin verificación JWT**, la llama Google) genera un .ics con
  un evento de todo el día por gasto y `RRULE` mensual/anual. Lee de `sync_records` mediante la
  función SQL `gastos_feed_items(token)` (security definer, solo `gastos_expenses`; **solo
  ejecutable por service_role**, la función usa `SUPABASE_SERVICE_ROLE_KEY` del entorno). El token
  privado vive en la tabla `calendar_feeds` (uno por usuario; se crea/rehace desde la app,
  `data/calendarFeed.ts`). Requiere sesión iniciada (la nube es la fuente del calendario).
  Google refresca las suscripciones cada varias horas.

### Módulo Rutas (rutas en moto)

- Ruta `/rutas`: lista por nombre (tocar abre Google Maps, lápiz edita/borra) y "Añadir ruta".
  Tabla `rutas_routes` (`name`, `url`, `archivedAt`; borrar = archivar).
- Recibe lo compartido desde Google Maps (`shareTarget.accepts` con `isGoogleMapsUrl` de
  core/lib/links: maps.app.goo.gl, goo.gl/maps, google.*/maps, maps.google.*). Abre `RouteSheet`
  con el enlace puesto y el foco en el nombre (obligatorio). Acepta otros enlaces http(s) con aviso.
- **Ruta con IA** (`/rutas/ia`, `AiRouteScreen`; rutas en `rutas/paths.ts`): salida, llegada o
  circular, duración en marcha y preferencias → Edge Function `supabase/functions/route-ai`
  (verifica JWT **y** exige rol `authenticated`: la clave anon legacy también es un JWT válido).
  Geocodifica con **OpenRouteService**, **Gemini** propone ≤ 8 paradas por secundarias con curvas
  (le pasamos la ruta directa y los km objetivo: sola calcula mal las distancias). **Autovía
  permitida para el acercamiento** (salir de la ciudad hasta la zona buena, o llegar al destino) y
  enlaces cortos (~15-20 km), nunca tramos largos dentro de la ruta (petición del usuario). ORS
  calcula la duración por el camino más rápido entre paradas (como Google, sin evitar autopistas)
  y, si se desvía > 20 %, Gemini corrige (hasta 2 veces).
  Nivel gratuito de Gemini: la búsqueda de Google da 429 y los Flash suelen dar 503/tardar, así que
  se prueba Flash con búsqueda → Flash sin búsqueda (20 s) → `gemini-flash-lite-latest` (el que
  responde, ~2 s). En las pruebas: 10–35 s por ruta. Devuelve un enlace
  `google.com/maps/dir/?api=1` con las paradas en coordenadas (Google admite 9). Secretos en Supabase:
  `GEMINI_API_KEY`, `ORS_API_KEY` y opcional `GEMINI_MODEL` (por defecto `gemini-flash-latest`).
  Cliente: `data/aiRoute.ts`. La ruta solo se guarda si pulsas «Guardar ruta» (nombre + enlace).

### Notificaciones push — `src/core/lib/notifications.ts`

- **Web Push con VAPID**. Clave pública en `notifications.ts` y en la Edge Function; la privada solo
  en el secreto `VAPID_PRIVATE_KEY` de Supabase (nunca en Git).
- Cada módulo declara sus avisos en `ModuleDefinition.notifications` (`{ id, label, description }`);
  Ajustes → Notificaciones (`pages/NotificationsSection.tsx`) pinta un interruptor por aviso y
  «Probar notificación». Activar pide permiso, suscribe y guarda la fila en `push_subscriptions`
  (`endpoint`, claves, `topics`, `time_zone`); los temas activos de este dispositivo van en
  `core_meta` (`push:topics`). Al abrir la app se vuelve a guardar (`refreshPushSubscription`).
  Requiere sesión iniciada y la PWA con service worker (no funciona en `npm run dev`).
- **Envío**: pg_cron (job `push-reminders`, cada 5 min) → Edge Function `push-reminders`
  (**sin JWT en la puerta**: comprueba el token de Vault `push_cron_token` con `push_cron_token_ok`, o
  la sesión del usuario con `auth.getUser` en el modo `test`). Decide qué toca por la hora local de
  cada suscripción y borra las caducadas (404/410). La función a veces falla al arrancar (503
  `connection timeout`): por eso cada aviso se puede mandar hasta **1 h después** de su hora y la
  tabla `push_sent` (`trabajo:entrada:<día>`) evita repetirlo.
- El servidor decide con lo que hay **en la nube**: al fichar, la app sincroniza al momento y al
  salir de la app (`flushPendingSync` en `engine.ts`); si no, el aviso de salida no sabe que estás dentro.
- **Service worker**: `public/push-sw.js` (JS plano, lo carga el `sw.js` de Workbox con
  `workbox.importScripts`). Muestra el aviso y, al tocarlo, abre/enfoca la app; si ya está abierta
  le manda `mi-vida:navigate` (`listenNotificationNavigation` cambia el hash).
- **Trabajo** (`trabajo/lib/clockNotification.ts`, petición del usuario): **una sola notificación**
  (tag `trabajo-fichar`) que sirve para entrar y salir. A las 9:00 (si hoy no ha fichado) llega
  «Hora de fichar la entrada» con botón «Fichar entrada»; al fichar la entrada la app la deja como
  «Estás trabajando» (silenciosa) con «Fichar salida»; a la hora de salida (19:00 L–J, 15:00 V; solo
  si sigue dentro) el servidor la sustituye con sonido. El botón abre `#/trabajo?fichar=entrada|salida`
  y `ClockScreen` ficha (si ya estabas en ese estado, solo lo avisa). El `tick` quita la notificación
  si ya no corresponde. **El horario está repetido en la Edge Function**: si cambias
  `lib/schedule.ts`, cambia también `workSchedule` en `supabase/functions/push-reminders`.

### Archivos (fotos) — `src/core/sync/files.ts`

- Los registros guardan solo el **id** del archivo; el contenido va en la tabla `core_files`
  (`id, blob, uploaded 0/1`, no se sincroniza como registro) y en Supabase Storage, bucket privado
  `files`, ruta `<user_id>/<id>` (políticas por carpeta en `supabase/schema.sql`; solo imágenes ≤ 2 MB).
- `saveFile(blob)` → id (local, `uploaded: 0`); la sincronización llama a `uploadPendingFiles` **antes**
  de subir registros. `getFileBlob`/`useFileUrl(id)` leen de local o descargan y cachean.
  `deleteFile` borra local y nube (si falla, queda huérfano). **No van en la copia JSON.**

### Módulo Armario

- Pestañas (`ArmarioTabs`): **Armario** (`/armario`) y **Outfits** (`/armario/outfits`). Otras rutas
  (`armario/paths.ts`): `/armario/seccion/:id` (cuadrícula), `/armario/outfit/nuevo` y `/armario/outfit/:id`.
- Tablas: `armario_sections` (editables; seed con ids fijos `seccion-<slug>` para no duplicar entre
  dispositivos), `armario_garments` (`sectionId`, `photoId`, `archivedAt` y tres campos opcionales
  pedidos por el usuario: `brand`, `size` texto libre y `priceCents` céntimos o null; sustituyen a los
  antiguos `name`/`note`, que pueden quedar en registros viejos pero no se usan; `withDefaults` completa
  los que faltan al leer; texto bajo la foto con `lib/label.ts` → "Levi's · T. 32", precio en la sección) y
  `armario_outfits` (`name`, `garmentIds` en orden de elección, varias de la misma sección).
  Borrar prenda/outfit = archivar; una sección solo se borra vacía. Los outfits muestran las prendas
  borradas atenuadas con «Ya no está».
- **Foto con fondo blanco** (`lib/photo.ts`): reduce a 1024 px → quita el fondo **en el móvil** con
  `@imgly/background-removal` (modelo `isnet_quint8`, CPU; la GPU no fue más rápida) → recorta la
  prenda por el alfa → la centra en un cuadrado blanco de 800 px (WebP). Si falla, avisa y usa la
  foto original recortada a cuadrado; el usuario puede alternar «Fondo blanco / Foto original».
  La librería va en un **Web Worker** (`lib/bgWorker.ts`) porque usa `new Function` y WebAssembly
  desde `blob:`: así la CSP de la app no se relaja (ver docs/SEGURIDAD.md). El modelo (~40 MB)
  se descarga de `staticimgly.com` la primera vez y Workbox lo cachea (`armario-ia`). En el PC de
  pruebas tarda ~20 s por foto (sin multihilo: no hay cross-origin isolation). Licencia AGPL-3.0.
- `GarmentSheet` (añadir/editar: Hacer foto / Galería, sección en chips, marca, talla y precio) se usa
  mediante `useGarmentEditor` (hoja + confirmación de borrado). `SectionsSheet`: renombrar tocando
  el nombre, subir/bajar, borrar y añadir.

### Componentes compartidos útiles para módulos nuevos

- `core/components/MoneyField` — campo de importe en euros (Deudas, Gastos fijos).

- `core/components/BottomTabs` — pestañas inferiores de un módulo.
- `core/components/MonthCalendar` (+ `monthRange`, `shiftMonth`) — calendario mensual con días
  marcados y texto por día. (El calendario de Gym es anterior y aún no lo usa.)

## Seguridad (ver `docs/SEGURIDAD.md`)

- **Nunca** una clave secret/service_role en el código ni en Git. Solo la publishable.
- Todo `href`/`src` con datos de usuario pasa por `safeHttpUrl` (core/lib/links): nada de `javascript:`.
- CSP en `vite.config.ts` (`CSP`) y en `vercel.json`: si la app necesita hablar con otro dominio,
  añádelo a `connect-src` en los dos sitios (si no, el navegador lo bloquea). Excepción: el worker
  de quitar fondos del Armario tiene su propia CSP (no hereda la `<meta>`).
- Validación en servidor: restricciones en `supabase/schema.sql`; Edge Functions con límites de
  tamaño, CORS solo para la app (`ALLOWED_ORIGINS` en link-preview) y errores genéricos.
- `calendar-feed` va sin JWT a propósito (token privado en la URL); `link-preview` y `route-ai` con
  JWT **y** `isSignedIn` (rol `authenticated`): verify_jwt solo no basta, la clave anon legacy
  también es un JWT válido. Toda Edge Function nueva que sea "solo con sesión" debe hacer lo mismo.
- Hay conector MCP de Supabase: SQL con `apply_migration` (y refleja el cambio en
  `supabase/schema.sql`) y Edge Functions con `deploy_edge_function` (respeta `verify_jwt`).
  Tras cambios de BD, revisa `get_advisors` (security).
- Workflows: acciones fijadas por SHA y permisos mínimos.

## Despliegue

- Build estático en `dist/` con rutas relativas (`base: './'`) + HashRouter → sirve en cualquier ruta.
- Vercel: `vercel.json` (sin caché para `sw.js`/`index.html`, caché larga para `assets/`).
- GitHub Pages: `.github/workflows/deploy-pages.yml` (Source: GitHub Actions) en cada push a `main`.
- La PWA solo es instalable/offline bajo HTTPS (o `localhost`).

## Convenciones de UI

- Mobile-first, ancho máximo `max-w-xl`. Objetivos táctiles ≥ 44px (`size-11`, `h-11`, `h-14`).
- Toda pantalla usa `<Screen title backTo=… actions=… footer=…>`. **Cada pantalla tiene `backTo`**
  salvo el inicio. Las acciones principales van en `footer` (zona del pulgar).
- Formularios y confirmaciones en `<Sheet>` / `<ConfirmSheet>` (panel inferior), no en modales centrados.
- Pesos en kg, paso de 2,5. Mostrar con `formatKg`, leer inputs con `parseDecimal` (acepta coma).
- Rutas en español: `/gym/rutina/:id`, `/ajustes`…

## Cómo añadir un módulo nuevo

1. Crea `src/modules/<id>/` copiando la forma de `gym/` (`index.ts`, `routes.tsx`, `screens/`, `data/`).
2. En `data/schema.ts` define sus tablas con prefijo `<id>_`. Implementa `exportData`, `importData`
   (y `seed` si tiene datos iniciales) y añádelos en `data` del `ModuleDefinition`.
3. En `index.ts` exporta el `ModuleDefinition` (`id`, `name`, `description`, `icon` de lucide,
   `color` = `'bg-accent/15 text-accent'` (hoy no se usa), `path`, `routes`, `data`, y
   `widget` = su tarjeta del Panel en `components/<Id>Widget.tsx` con `WidgetCard`; opcional
   `useBadge` para el dato junto a su nombre en la barra lateral).
4. Añádelo al array de `src/modules/registry.ts`.
5. Si ha añadido tablas, sube `DB_VERSION` en `src/core/db/setup.ts`.
6. `npm run build` y prueba. El módulo aparece en el inicio y entra solo en la copia de seguridad.

Un módulo nunca importa de otro módulo. Lo compartido va a `src/core/`.

## Flujo de trabajo

- Commits pequeños por fase o funcionalidad, mensajes en español.
- Antes de commitear: `npm run build` sin errores.
