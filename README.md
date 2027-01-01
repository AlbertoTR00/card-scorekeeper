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

## Despliegue en GitHub Pages

El workflow `.github/workflows/deploy.yml` ejecuta pruebas, lint y compilación al actualizar `main`, y publica `dist` en GitHub Pages. En la configuración del repositorio, selecciona **Settings → Pages → Build and deployment → GitHub Actions**. El sitio se compila con la ruta base `/card-scorekeeper/`.

La app incluye un manifiesto instalable y un service worker que almacena la interfaz para el uso sin conexión. En iPhone, abre el sitio en Safari y usa **Compartir → Añadir a pantalla de inicio**. Los datos no se sincronizan entre dispositivos; exporta una copia para transferirlos.

## Ampliar con otro juego

1. Implementa un `CardGameDefinition` en `src/games/` con `id`, `name`, `description` y la función `scoreValue` para convertir una entrada de ronda en puntos.
2. Añádelo a `games` en `src/games/registry.ts`.
3. Añade sus reglas de cálculo y pruebas en su propio módulo. Los tipos compartidos de jugadores, rondas y partidas viven en `src/games/types.ts`; el almacenamiento/versionado está separado en `src/data/storage.ts`.
4. Integra las opciones específicas de ese juego en la configuración y el marcador. Las partidas guardan el `gameId` para conservar cada sesión asociada al juego que la creó.

Robin solo aplica lo indicado en la libreta: registra la puntuación introducida, «Robin (R)» equivale a cero y quien alcanza el límite queda eliminado de rondas posteriores. La finalización de la partida se confirma manualmente.
