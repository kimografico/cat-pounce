# Emparejamiento tele ↔ móvil

Este documento explica cómo se emparejan la app de la tele (`index.html`) y el mando web del móvil (`remote.html`) usando un código de sala y un relay WebSocket en Cloudflare.

## Resumen

- La **tele** genera un código de sala de 6 caracteres (ej. `A7K2QM`).
- La tele muestra el código y un **QR** que abre el mando con `?room=CODIGO`.
- El **móvil** abre `remote.html?room=CODIGO`, se conecta al relay y envía mensajes.
- El **relay** (Worker + Durable Object) solo reenvía mensajes entre los dos miembros de esa sala.
- Cada sala admite como máximo **1 tele y 1 móvil**.

```text
┌──────────────┐      QR / código      ┌──────────────┐
│   Tele (TV)  │ ───────────────────▶  │  Móvil (web) │
│  index.html  │                       │  remote.html │
└──────┬───────┘                       └──────┬───────┘
       │  WS /ws?room=ABC123&role=tv           │  WS /ws?room=ABC123&role=remote
       └──────────────┐     ┌──────────────────┘
                      ▼     ▼
              ┌──────────────────────┐
              │ Cloudflare Worker    │
              │  /ws  -> Durable Obj │
              │  sala "ABC123"       │
              └──────────────────────┘
```

## Código de sala

- Se genera en la tele con `createRoomCode()` (`src/core/protocol.ts`).
- Longitud: 6 caracteres.
- Alfabeto sin ambiguos: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sin `0/O/1/I`).
- Se normaliza con `normalizeRoomCode()` (trim + mayúsculas).
- La tele lo guarda en la URL (`?room=...`) con `history.replaceState`, así se mantiene al recargar.
- El móvil lo lee de `?room=` y también permite escribirlo a mano.

## QR y URL del mando

La tele construye la URL del mando en `buildRemoteUrl()` (`src/tv/App.tsx`):

1. Si `VITE_REMOTE_URL` está definida y no es placeholder, la usa.
2. Si no, pero `VITE_RELAY_URL` apunta a un host público, usa `https://<host-del-relay>/remote.html?room=...` (mismo dominio donde se despliega el worker).
3. Si no, fallback local: `remote.html?room=...` en el mismo origen.

El QR se genera en cliente con la librería `qrcode` (`QRCode.toDataURL`) y se muestra en un overlay.

### Visibilidad del código

- El overlay (código + QR + URL) se muestra al arrancar la tele.
- Se **oculta automáticamente** cuando un móvil se conecta (`peer joined`).
- Se puede mostrar/ocultar con **Play/Pausa** en el mando de TV (o `P` en navegador).
- Cuando está oculto y no hay móvil, queda un indicador pequeño con la sala y la pista de Play/Pausa.

## Conexión al relay

### Tele

`src/tv/relay.ts` crea el WebSocket:

- URL: `VITE_RELAY_URL` (si está configurada) o fallback.
- Fallback local: `ws://<hostname>:8787/ws?room=...&role=tv` (el worker de dev escucha en 8787).
- Fallback en host público: `wss://<host-actual>/ws?room=...&role=tv`.
- Si el bundle se compiló con una URL local pero la página se abre desde un host público, se ignora la URL local y se usa el host actual.

### Móvil

`src/remote/connection.ts` hace lo mismo con `role=remote`.

### Mensajes

El móvil envía solo mensajes válidos (`src/core/protocol.ts`):

```ts
type RemoteMessage =
  | { type: 'move'; dx: number; dy: number } // joystick, -1..1
  | { type: 'pointer'; id: string }
  | { type: 'auto'; enabled: boolean }
  | { type: 'target'; x: number; y: number } // trackpad, posición normalizada 0..1
  | { type: 'targetRelease' };
```

El worker valida con `parseRemoteMessage()` y solo reenvía mensajes válidos al otro miembro de la sala. `parseRemoteMessage` exige números finitos, rangos válidos y ninguna propiedad extra.

## Relay (Worker + Durable Object)

### Worker (`worker/src/index.ts`)

- `GET /health` → `{ ok: true, service: "cat-pounce-relay" }`
- `GET /ws?room=ABC123&role=tv|remote` → valida sala/rol y delega al Durable Object de esa sala.
- Cualquier otra ruta → sirve assets estáticos (`dist/`, incluye `remote.html`).

### Durable Object (`worker/src/room.ts`)

- Una instancia por sala (`idFromName(room)`).
- Acepta WebSocket con hibernation API (`acceptWebSocket`).
- Guarda el rol en `serializeAttachment`.
- Máximo 1 `tv` y 1 `remote`: si se conecta el mismo rol, reemplaza la conexión anterior.
- Al conectar:
  - envía `welcome` al nuevo cliente;
  - envía `peer joined` al nuevo cliente por cada rol que ya estaba en la sala (útil tras reconexión);
  - avisa al otro cliente con `peer joined`.
- Al recibir mensaje: valida formato y lo reenvía al otro.
- Al cerrar/error: notifica `peer left`.

## Reconexión

Tanto tele como móvil:

- detectan cierre de socket y reintentan tras 1500 ms;
- no reintentan si el cierre fue intencional (`close()`);
- al reconectar, la tele recibe el estado real de presencia por los mensajes `peer`;
- al perder conexión, la tele limpia la entrada remota (`dx=0,dy=0`) para que el puntero no quede “empujado”.

Además, el mismo rol puede reconectar y reemplaza su sesión anterior en la sala.

### Cierre de salas

Una sala no se queda abierta indefinidamente:

- Si se va uno de los dos extremos, el compañero recibe `peer left` y se cierra solo tras **5 s** de gracia (para no cortar una reconexión inmediata).
- Si llega un cliente nuevo con el mismo rol que el que se fue, se cancela ese cierre: es una reconexión, no una sala vacía.
- Toda conexión o mensaje válido rearma un **alarm de 30 min**. Cuando salta, el Durable Object cierra los sockets abiertos (`1000`) y borra el estado de la sala.
- Los clientes interpretan ese cierre como una desconexión normal y vuelven a conectarse. La sala queda limpia, aunque el Durable Object siga existiendo de forma latente en Cloudflare.

## Configuración para probar en remoto

### 1. Build y despliegue

```bash
pnpm build
pnpm worker:deploy
```

El deploy publica el Worker y los assets (`remote.html`) en el subdominio `workers.dev` (salvo que haya dominio propio).

### 2. URL del despliegue actual

- Worker / mando: `https://cat-pounce-relay.kimo-grafico.workers.dev/remote.html`
- Health: `https://cat-pounce-relay.kimo-grafico.workers.dev/health`
- WebSocket: `wss://cat-pounce-relay.kimo-grafico.workers.dev/ws`

Si el despliegue cambia de subdominio, la salida de `wrangler deploy` muestra la nueva URL.

### 3. Variables de la tele

En `.env` (para la app de la tele ejecutada en navegador/PC):

```env
VITE_RELAY_URL=wss://cat-pounce-relay.kimo-grafico.workers.dev/ws
VITE_REMOTE_URL=https://cat-pounce-relay.kimo-grafico.workers.dev/remote.html
```

Luego reinicia `pnpm dev` o recompila `pnpm build`.

### 4. Prueba real

1. Abre la tele en el PC (`pnpm dev`) con el `.env` remoto.
2. La tele muestra sala + QR.
3. Escanea el QR con el móvil (abre el mando desplegado).
4. Comprueba en la tele: “Móvil: conectado”.
5. Mueve el panel táctil: el puntero se mueve en la tele.
6. Corta/red móvil o recarga: debe reconectar.

## Notas de seguridad / alcance

- El relay no autentica usuarios; la seguridad práctica de v1 es el código aleatorio de 6 caracteres.
- Solo se aceptan mensajes con el formato esperado; el resto se ignora o cierra con error.
- CORS/origen no es el mecanismo principal aquí: el control viaja por WebSocket y la validación es por sala/rol/formato.
- No hay persistencia de mensajes: el relay solo reenvía en tiempo real.
