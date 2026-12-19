# Cat Pounce

Un puntero se mueve sobre un fondo negro y mis gatos lo persiguen. Es el juego que hice para entretenerlos con el **proyector de casa**: la tele muestra el canvas a pantalla completa y el móvil hace de mando a través de Internet.

## Qué hace

### En la tele (`index.html`)

- Fondo negro a pantalla completa dibujado con Canvas 2D; el puntero escala al redimensionar y respeta `devicePixelRatio`.
- Nueve punteros dibujados con Canvas 2D: Láser, Pez, Pez 2, Ratón, Mosca, Lagartija, Serpiente, Araña y Manta Ray. Todos menos el láser giran suavemente hacia la dirección en la que se mueven. El último elegido se guarda en `localStorage` y se recupera al recargar.
- Mando de TV / teclado: las flechas mueven con aceleración, inercia y velocidad máxima; Centro/Enter/Espacio (pulsación corta) cambia de puntero y (pulsación larga) activa o desactiva el modo automático; Play/Pausa (o `P` en el navegador) muestra u oculta el emparejamiento.
- **Modo automático:** alterna pausas breves, movimientos, acelerones y escondites por un borde, siempre dentro del tercio inferior de la pantalla. Cualquier entrada manual lo desactiva.

### En el móvil (`remote.html`)

- Mando web con dos modos:
  - **Joystick:** se toca y se arrastra desde cualquier punto; la dirección y la distancia al centro indican dirección y velocidad. Envía como máximo un mensaje `move` por frame.
  - **Trackpad:** el panel representa la pantalla completa; al tocar un punto se envía su posición normalizada y el puntero se desplaza suavemente hasta allí. Al levantar el dedo se queda donde estaba.
- En vertical muestra el código de sala, el estado de la conexión, el selector de modo, el panel táctil, los botones para elegir puntero y el interruptor de automático.
- En horizontal muestra solo el control a pantalla completa, con un botón arriba para cambiar entre joystick y trackpad.
- El cambio de puntero y el modo automático viajan por el mismo canal que el movimiento.

### Emparejamiento

- La tele genera un código de sala aleatorio de 6 caracteres sin ambiguos (`0/O`, `1/I` excluidos) y muestra un QR que abre `remote.html?room=CODIGO`. El código también queda en la URL de la tele, así se conserva al recargar.
- El QR y el código se ocultan automáticamente cuando se conecta un móvil; se pueden volver a mostrar con Play/Pausa.
- Cada sala admite **una tele y un móvil**. Si un rol se conecta de nuevo, sustituye a la sesión anterior, lo que facilita la reconexión.
- Si se corta el WebSocket, ambos extremos reintentan cada 1,5 s. Mientras tanto la tele limpia la entrada remota para que el puntero no quede "empujado".
- Las salas se cierran solas: si se va un extremo, el compañero se cierra tras 5 s de gracia; si no hay conexiones ni mensajes durante 30 min, el Durable Object cierra los sockets y borra su estado.
- La seguridad de v1 es únicamente el código aleatorio de la sala: no hay cuentas ni autenticación de usuarios.

## Cómo está hecho

### Stack

Node 24, pnpm, React 19, TypeScript estricto, Vite (dos entradas: tele y mando), Tailwind CSS 4 para la interfaz (el canvas de la tele no lo usa), Canvas 2D sin librerías de animación, Vitest y Cloudflare Workers + Durable Objects para el relay.

### Estructura

| Carpeta         | Contenido                                                                   |
| --------------- | --------------------------------------------------------------------------- |
| `src/core/`     | Movimiento, orientación, modo automático y protocolo. Lógica pura, sin DOM. |
| `src/pointers/` | Registro de punteros y preferencia guardada en `localStorage`.              |
| `src/tv/`       | Canvas, bucle de animación, teclado, conexión relay y UI de emparejamiento. |
| `src/remote/`   | Panel táctil, selector de puntero y conexión del móvil.                     |
| `worker/`       | Worker HTTP y Durable Object `CatRoom` (relay + assets).                    |

`src/core` es la capa reutilizable: el navegador y el Worker importan el mismo `protocol.ts`, así que el contrato del juego tiene una sola definición. `src/pointers/storage.ts` guarda el último puntero elegido en `localStorage`; tele y móvil lo leen al arrancar.

### Movimiento y dibujo

- `src/core/movement.ts` integra posición y velocidad (px/s) con el tiempo transcurrido: aceleración, fricción, velocidad máxima y margen con los bordes. Tras un cambio de pestaña el paso se limita a 50 ms para evitar saltos.
- `src/core/orientation.ts` calcula la dirección con `atan2` de la velocidad y gira por el camino corto; por debajo de un umbral conserva el ángulo anterior para evitar vibraciones en reposo.
- `src/tv/App.tsx` combina en un único `requestAnimationFrame` la entrada del teclado, del móvil, del trackpad y del modo automático. El teclado tiene prioridad cuando se usan a la vez.

### Comunicación tele ↔ móvil

```text
móvil (role=remote) -- mensajes --> /ws?room=ABC123 --> Worker --> CatRoom "ABC123" --> tele (role=tv)
```

- El **Worker** (`worker/src/index.ts`) expone `/health`, valida la sala en `/ws` y delega en el Durable Object correspondiente. El resto de rutas sirve los archivos estáticos de `dist/`, incluido `remote.html`.
- El **Durable Object** (`worker/src/room.ts`) existe uno por sala (`idFromName(room)`), mantiene las conexiones con la WebSocket Hibernation API y guarda el rol de cada socket con `serializeAttachment` para sobrevivir a la hibernación. Avisa con `welcome` y `peer joined`/`peer left`.
- El relay **valida antes de reenviar** con `parseRemoteMessage()`: rechaza mensajes mal formados y no acepta propiedades extra.

| Mensaje                     | Uso                                                 |
| --------------------------- | --------------------------------------------------- |
| `{ type: 'move', dx, dy }`  | Joystick; componentes en el rango -1..1.            |
| `{ type: 'pointer', id }`   | Cambia el puntero activo.                           |
| `{ type: 'auto', enabled }` | Activa o desactiva el modo automático.              |
| `{ type: 'target', x, y }`  | Trackpad; posición normalizada 0..1 de la pantalla. |
| `{ type: 'targetRelease' }` | El dedo se levanta del trackpad.                    |

### Pruebas

`pnpm test` ejecuta Vitest sobre la lógica pura (`movement`, `orientation`, `auto`, `protocol`), el registro de punteros, la reconexión de tele y móvil, y el Worker/Durable Object. La cobertura de `src/core` tiene un umbral configurado del 85 %. `pnpm typecheck` comprueba los tipos.

### Comprobaciones antes de subir cambios

Antes de cada `git push`, el hook `pre-push` de Husky ejecuta en local `pnpm typecheck`, `pnpm lint` y `pnpm test:coverage`, en ese orden. Si alguno falla, el push se cancela. Husky se instala solo al hacer `pnpm install` gracias al script `prepare` de `package.json`, así que no hay que configurar nada a mano. Para saltárselo en una ocasión puntual: `git push --no-verify`.

Además, en GitHub el repositorio ejecuta el workflow de **Deploy** (build del front y despliegue del Worker) y también pasan las comprobaciones de **CodeQL** (análisis estático de seguridad) y **Dependabot** (alertas y actualizaciones de dependencias) sobre el código y sus dependencias.

## Desarrollo

```bash
pnpm install
pnpm dev          # tele: http://localhost:5173/
                  # mando: http://localhost:5173/remote.html?room=ABC123
pnpm worker:dev   # relay local en http://127.0.0.1:8787
```

En local la web se conecta sola al relay del puerto 8787. Para apuntar a un relay desplegado, copia `.env.example` a `.env` y rellena `VITE_RELAY_URL` y `VITE_REMOTE_URL`.

## Despliegue

El Worker hace dos cosas: el relay WebSocket en `/ws` y servir los assets del build (`dist/`), incluido `remote.html`.

```bash
pnpm build
pnpm worker:deploy
```

El despliegue actual está en `https://cat-pounce-relay.kimo-grafico.workers.dev`:

- Mando: `https://cat-pounce-relay.kimo-grafico.workers.dev/remote.html`
- Salud del relay: `https://cat-pounce-relay.kimo-grafico.workers.dev/health`
- WebSocket: `wss://cat-pounce-relay.kimo-grafico.workers.dev/ws?room=ABC123&role=remote`

Después, configura la tele con las URLs públicas en `.env` y reinicia `pnpm dev` o vuelve a compilar:

```env
VITE_RELAY_URL=wss://cat-pounce-relay.kimo-grafico.workers.dev/ws
VITE_REMOTE_URL=https://cat-pounce-relay.kimo-grafico.workers.dev/remote.html
```

Si `VITE_REMOTE_URL` no está definida pero `VITE_RELAY_URL` apunta a un host público, el QR usa `https://<host-del-relay>/remote.html?room=...`.

Para probarlo de verdad: abre la tele en el PC, escanea el QR con el móvil, mueve el panel táctil y comprueba que el puntero se mueve en el proyector; corta la red y verifica que reconecta.

## Documentación de las fases

- [`docs/arquitectura.md`](docs/arquitectura.md): decisiones de diseño (capas puras, físicas por `dt`, prioridad de entradas, ciclo de vida de las salas y preferencias locales).
- [`docs/emparejamiento.md`](docs/emparejamiento.md): sala, QR y reconexión.
- [`docs/comunicacion-remote-tv.md`](docs/comunicacion-remote-tv.md): por qué WebSocket, Worker y Durable Object.
- [`docs/configuracion-inicial.md`](docs/configuracion-inicial.md): qué hace cada archivo de configuración.

Estos documentos explican las decisiones tomadas durante el proyecto; el resumen de arriba refleja el estado final del código.

## Alcance

Fuera de este proyecto: sonidos, subida de punteros propios, cuentas, estadísticas y empaquetado nativo. El mando depende del relay para controlar la tele; la interfaz sigue disponible y reintenta la conexión si el relay no responde.

## Scripts útiles

- `pnpm dev`: web en desarrollo
- `pnpm build`: compila la web
- `pnpm typecheck`: comprobación de tipos
- `pnpm worker:dev`: relay en local
- `pnpm worker:deploy`: despliega relay + mando web
