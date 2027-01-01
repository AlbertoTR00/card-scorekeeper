# Libreta · Puntuación de cartas

PWA mobile-first para anotar partidas de cartas. Empieza con Robin y guarda todos los datos en el navegador del dispositivo; no necesita servidor, cuenta, backend ni conexión para registrar partidas.

## Desarrollo

Requisitos: Node.js 22 o posterior.

```sh
npm ci
npm run dev
```

Comprobaciones locales:

```sh
npm test
npm run lint
npm run build
```

Los datos se conservan en `localStorage` del navegador. Desde la pantalla principal se puede exportar o importar una copia JSON. La importación reemplaza los datos locales actuales.

## Sincronización en la nube y perfiles

La app funciona localmente si no se configuran credenciales. Para sincronizar entre dispositivos se integra con Supabase en un plan gratuito sujeto a cuotas:

1. Crea un proyecto Supabase y ejecuta `supabase/schema.sql` en el SQL Editor.
2. Copia la Project URL y la clave pública `anon` desde Project Settings → API.
3. En GitHub, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como Actions secrets del repositorio. Para desarrollo local, copia `.env.example` a `.env.local` y completa esos dos valores.
4. Habilita Email/Password y el registro de usuarios en Authentication. Configura la Site URL y Redirect URL con `https://albertotr00.github.io/card-scorekeeper/`. La pantalla de la app permite crear una cuenta e iniciar sesión.

Las partidas y los perfiles se pueden consultar públicamente; para crear o cambiar partidas hay que iniciar sesión. Como se acordó, cualquier cuenta autenticada puede modificar cualquier partida. Los perfiles de jugador son fichas compartidas y reutilizables, no necesitan cuenta propia. Las estadísticas de partidas y rondas se agrupan por perfil y se calculan a partir del historial compartido. Los nombres normalizados se reutilizan para evitar perfiles duplicados.

Al iniciar sesión por primera vez, las partidas locales se pueden publicar en la nube tras confirmar; serán visibles para todos. Los cambios se guardan primero en el dispositivo y luego se sincronizan. Si falta configurar Supabase o no hay conexión, la aplicación continúa en modo local. No incluyas nunca una clave `service_role` en la app; el navegador solo usa la clave pública `anon` y las políticas RLS del esquema.

## Despliegue en GitHub Pages

El workflow `.github/workflows/deploy.yml` ejecuta pruebas, lint y compilación al actualizar `main`, habilita GitHub Pages y publica `dist`. El sitio se compila con la ruta base `/card-scorekeeper/`.

La app incluye un manifiesto instalable y un service worker que almacena la interfaz para el uso sin conexión. En iPhone, abre el sitio en Safari y usa **Compartir → Añadir a pantalla de inicio**. Los datos no se sincronizan entre dispositivos; exporta una copia para transferirlos.

## Ampliar con otro juego

1. Implementa un `CardGameDefinition` en `src/games/` con `id`, `name`, `description` y la función `scoreValue` para convertir una entrada de ronda en puntos.
2. Añádelo a `games` en `src/games/registry.ts`.
3. Añade sus reglas de cálculo y pruebas en su propio módulo. Los tipos compartidos de jugadores, rondas y partidas viven en `src/games/types.ts`; el almacenamiento/versionado está separado en `src/data/storage.ts`.
4. Integra las opciones específicas de ese juego en la configuración y el marcador. Las partidas guardan el `gameId` para conservar cada sesión asociada al juego que la creó.

En partidas nuevas de Robin, «Robin (R)» equivale a cero y el jugador queda eliminado al superar el límite; llegar exactamente al límite no lo elimina. Las partidas ya guardadas conservan su regla anterior para no alterar partidas en curso o partidas antiguas. La finalización de una partida se confirma manualmente.
