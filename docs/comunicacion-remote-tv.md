# Tarea 8: comunicación en tiempo real con Worker + Durable Object

Este documento explica cómo se ha montado la comunicación entre la tele y el móvil en Cat Pounce, y por qué se ha hecho así.

## Objetivo

La tele y el móvil deben poder hablar entre sí por Internet:

- el móvil envía mensajes (`move`, `pointer`, `auto`, `target`, `targetRelease`);
- la tele los recibe y mueve el puntero.

No vale con que ambos estén en la misma red local de forma directa: el control remoto tiene que funcionar a través de una URL web (`remote.html`) contra un servicio desplegado. Para eso hace falta un "punto de encuentro" en la nube. Ese punto de encuentro es el **relay**.

## La idea: un relay con salas

Un relay es un servidor que recibe un mensaje de un cliente y lo reenvía a otro.

Como puede haber más de una tele usando la app, no podemos reenviar a todo el mundo. Se usa un **código de sala**:

```text
tele  ─┐
       ├─ sala ABC123 ─ relay ─ reenvía mensajes válidos
móvil ─┘
```

- La tele se conecta a la sala `ABC123` con rol `tv`.
- El móvil se conecta a la sala `ABC123` con rol `remote`.
- El relay solo reenvía mensajes entre miembros de esa sala.
- Cada sala admite como máximo **una tele y un móvil** (regla del spec).

## Por qué WebSocket

HTTP normal funciona como pregunta/respuesta: el cliente pide algo y el servidor responde. No sirve bien para enviar movimientos continuos en tiempo real.

**WebSocket** abre una conexión persistente:

```text
cliente <=============================> servidor
          conexión abierta (bidireccional)
```

Mientras la conexión está abierta, cualquiera de los dos lados puede enviar mensajes en cualquier momento. Eso encaja con el mando:

- el móvil envía `move` muchas veces por segundo;
- la tele recibe esos mensajes al instante.

## Por qué Cloudflare Worker + Durable Object

Hay dos piezas:

### 1. Worker (`worker/src/index.ts`)

Es el punto de entrada HTTP. Recibe la petición y decide qué hacer:

- `GET /health` → responde que el servicio está vivo.
- `GET /ws?room=ABC123&role=tv` → valida la sala y pasa la petición al Durable Object correcto.

El Worker no guarda la lista de conexiones. Su trabajo es enrutar.

### 2. Durable Object (`worker/src/room.ts`)

Un Durable Object (DO) es un objeto con estado gestionado por Cloudflare. La clave es esta línea:

```ts
const id = env.CAT_ROOM.idFromName(room);
const stub = env.CAT_ROOM.get(id);
return stub.fetch(request);
```

`idFromName(room)` hace que el mismo código de sala vaya siempre al mismo DO. Es decir:

- sala `ABC123` → siempre el mismo objeto `CatRoom`;
- sala `XYZ789` → otro objeto `CatRoom`.

Eso permite que el DO tenga en memoria las conexiones WebSocket de esa sala. Es el lugar natural para saber "quién es la tele y quién es el móvil de esta sala".

## Flujo de conexión

1. El cliente abre un WebSocket a:

   ```text
   ws://127.0.0.1:8787/ws?room=ABC123&role=tv
   ```

2. El Worker valida `room` y busca el DO de `ABC123`.
3. El DO valida el rol, comprueba que no haya ya otro cliente con ese rol y acepta el WebSocket.
4. El DO guarda datos de la conexión (sala y rol) usando `serializeAttachment`.
5. El DO responde con `welcome` y avisa al otro miembro con `peer joined`.

Mensaje de bienvenida:

```json
{ "type": "welcome", "room": "ABC123", "role": "tv" }
```

Aviso al otro miembro:

```json
{ "type": "peer", "role": "remote", "event": "joined" }
```

## Flujo de un mensaje

Cuando el móvil envía:

```json
{ "type": "pointer", "id": "fish" }
```

ocurre esto en `webSocketMessage`:

1. El DO recupera el adjunto del socket (sala/rol) para saber quién habla.
2. Comprueba que el mensaje es texto JSON.
3. Lo valida con `parseRemoteMessage`.
4. Si es válido, lo reenvía al resto de sockets de la sala.
5. Si no es válido, cierra la conexión con error.

Solo se reenvían mensajes válidos. Esto evita que el relay transporte basura o datos con forma inesperada.

## Validación del protocolo

El contrato del spec es:

```ts
type RemoteMessage =
  | { type: 'move'; dx: number; dy: number } // joystick, -1..1
  | { type: 'pointer'; id: string }
  | { type: 'auto'; enabled: boolean }
  | { type: 'target'; x: number; y: number } // trackpad, 0..1
  | { type: 'targetRelease' };
```

La validación está en `src/core/protocol.ts` (lógica pura, sin DOM):

- `move`: `dx` y `dy` deben ser números finitos.
- `pointer`: `id` debe ser un string no vacío.
- `auto`: `enabled` debe ser booleano.
- `target`: `x` e `y` deben ser números finitos entre 0 y 1 (posición normalizada del panel).
- `targetRelease`: solo la propiedad `type`.
- No se aceptan propiedades extra.

Ejemplo de rechazo:

```json
{ "type": "move", "dx": "mucho", "dy": 1 }   // inválido
{ "type": "auto", "enabled": true, "x": 1 }   // inválido (propiedad extra)
{ "type": "hack" }                            // inválido
```

Poner esta lógica en `src/core` permite reutilizarla después en la tele o en el mando, y mantiene la regla del proyecto de que `src/core` no toca el DOM.

## Por qué `serializeAttachment`

El DO usa la API de WebSocket Hibernation de Cloudflare. Con esta API, el runtime puede "hibernar" el objeto cuando no hay trabajo, sin perder las conexiones WebSocket.

El problema: si el objeto se despierta más tarde, necesitamos saber qué rol tenía cada socket. `serializeAttachment` guarda un pequeño dato asociado al socket:

```ts
server.serializeAttachment({ room: 'ABC123', role: 'tv' });
```

Al llegar un mensaje o un cierre, lo recuperamos con `deserializeAttachment()`.

## Reemplazo de conexión

Si se conecta una segunda tele a la misma sala, la conexión anterior de `tv` se cierra y la nueva la sustituye:

```ts
const previous = existing[roleParam];
if (previous) {
  previous.close(1000, 'Reemplazado por una nueva conexión.');
}
```

Esto simplifica la reconexión (tarea 10): si la tele recarga, puede volver a entrar como `tv` sin bloquear la sala.

Para que la sala tampoco quede abierta cuando nadie la usa, el DO programa un `alarm`: 5 s después de que se vaya un extremo cierra al compañero (salvo que haya llegado un sustituto del mismo rol), y 30 min después de la última conexión o mensaje válido cierra los sockets y borra el estado con `deleteAll()`.

## Por qué la prueba se hace con `node -e`

`ws://127.0.0.1:8787/...` es una URL de WebSocket, no un comando de shell. Por eso esto falla en bash:

```bash
ws://127.0.0.1:8787/ws?room=ABC123&role=tv   # bash intenta ejecutarlo
```

Para probarlo se usa un cliente WebSocket. Node 24 incluye `WebSocket`, así que podemos hacer:

```bash
node -e "const ws=new WebSocket('ws://127.0.0.1:8787/ws?room=ABC123&role=tv'); ws.onmessage=e=>console.log(e.data);"
```

También se puede probar desde la consola del navegador (F12).

## Configuración Wrangler

`worker/wrangler.jsonc` registra el Worker y el DO:

```jsonc
{
  "name": "cat-pounce-relay",
  "main": "src/index.ts",
  "durable_objects": {
    "bindings": [
      { "name": "CAT_ROOM", "class_name": "CatRoom" }
    ]
  },
  "migrations": [
    { "tag": "v1", "new_sqlite_classes": ["CatRoom"] }
  ]
}
```

- `bindings` conecta el nombre `CAT_ROOM` del código con la clase `CatRoom`.
- `migrations` registra la clase del DO. `new_sqlite_classes` usa el almacenamiento SQLite moderno para Durable Objects.

## Archivos creados

- `src/core/protocol.ts`: tipos y validación del protocolo.
- `worker/src/index.ts`: Worker de entrada (rutas `/health` y `/ws`).
- `worker/src/room.ts`: Durable Object `CatRoom`.
- `worker/wrangler.jsonc`: configuración de Wrangler.

## Estado actual

Este documento describe la decisión original de la tarea 8. Después se completaron las tareas 9-12: `remote.html` envía estos mensajes desde el joystick y el trackpad, la tele muestra el QR y reconecta, el Worker está desplegado sirviendo también los assets, y la lógica pura y el relay tienen tests. El resumen final está en `README.md` y las decisiones de diseño en `docs/arquitectura.md`.
