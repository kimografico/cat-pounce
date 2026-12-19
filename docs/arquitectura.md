# Arquitectura y decisiones

Este documento recoge las decisiones de diseño que no se ven a simple vista en el código. Para el resumen funcional y los comandos, mira `README.md`; para el emparejamiento, `docs/emparejamiento.md`.

## 1. Capas y contrato compartido

`src/core` es lógica pura: no importa `document`, `window` ni `navigator`. Contiene la física del movimiento, la orientación, la máquina de estados del modo automático y el protocolo de mensajes.

La consecuencia importante es que `src/core/protocol.ts` lo importan **los tres extremos**: la tele, el móvil y el Worker. `parseRemoteMessage()` es por tanto la única definición de qué es un mensaje válido; el servidor la usa antes de reenviar, así que no puede propagar mensajes con forma inesperada ni propiedades extra.

Los punteros viven en `src/pointers`, con un archivo por cada uno y un registro (`index.ts`) que fija el orden en que se recorren con el botón Centro.

## 2. Movimiento y render

- `movement.ts` trabaja en píxeles y segundos: aceleración, fricción, velocidad máxima y un margen con los bordes. El resultado depende de `dt`, no de la frecuencia de refresco.
- El bucle de `src/tv/App.tsx` limita `dt` a 50 ms. Así, al volver de otra pestaña, el puntero no da un salto.
- El canvas se dimensiona con `devicePixelRatio` y se dibuja en coordenadas CSS (`context.setTransform`), para que se vea nítido en el proyector y en cualquier monitor.
- `orientation.ts` usa `atan2` de la velocidad y gira por el camino corto (`shortestAngleDelta`). Por debajo de un umbral de velocidad conserva el ángulo anterior: evita que el puntero tiemble al estar quieto.
- No hay librería de animación: todo es `requestAnimationFrame` y Canvas 2D.

## 3. Prioridad de entradas

En un mismo frame pueden llegar datos del teclado, del joystick, del trackpad y del modo automático. La regla es:

1. El **teclado/mando de TV** manda si hay alguna flecha pulsada.
2. Si no, manda el **trackpad** (objetivo absoluto) cuando hay un dedo tocando.
3. Si no, manda el **joystick** (entrada relativa del móvil).
4. El **modo automático** solo produce movimiento cuando no hay ninguna entrada manual; cualquier entrada lo desactiva.

Al perder la conexión o al irse el móvil, la tele pone la entrada remota a cero. Si no, el puntero seguiría "empujado" hacia la última dirección recibida.

## 4. Modo automático como máquina de estados

`auto.ts` alterna cuatro fases: `pause`, `move`, `dart` (acelerón) y `hide` (escondite breve junto a un borde). Cada fase tiene una duración aleatoria acotada y un objetivo dentro del tercio inferior de la pantalla, donde los gatos suelen estar.

La tele además aplica `clampToBottomThird()` después de integrar el movimiento, como red de seguridad. Las pausas duran menos de 3 s para cumplir el criterio del spec y las transiciones se hacen por el camino corto, sin saltos.

## 5. Relay, salas y cierre

El Worker enruta `/ws?room=...` a un Durable Object por sala (`idFromName`). El DO usa la WebSocket Hibernation API y guarda `{ room, role }` con `serializeAttachment`, de modo que al despertar de la hibernación sigue sabiendo quién es cada socket.

El ciclo de vida se controla en `worker/src/room.ts`:

- Un mismo rol se sustituye al reconectarse, lo que permite recargar la tele sin bloquear la sala.
- Si se va un extremo, se avisa al otro con `peer left` y se programa el cierre del compañero **5 s** después. Si en ese tiempo entra un sustituto del mismo rol, se cancela: es una reconexión.
- Cada conexión o mensaje válido rearma un **alarm de 30 min**. Al saltar, `alarm()` cierra los sockets (`1000`) y vacía el estado con `deleteAll()`.

Los clientes tratan ese `1000` como desconexión normal y reintentan. El DO queda latente en Cloudflare (no se elimina la instancia), pero sin conexiones ni estado. Limitación conocida: un móvil que insista en reconectar sin que exista la tele puede mantener la sala viva, porque cada conexión rearma el alarm.

## 6. Preferencia del último puntero

`src/pointers/storage.ts` guarda el id del puntero elegido en `localStorage` bajo `cat-pounce:pointer`. Lo escriben tanto la tele (cambio por Centro o por mensaje del móvil) como el mando (botón de puntero), y ambos lo leen al arrancar. Un id que ya no esté en el registro se ignora y se usa el primer puntero. Si el navegador bloquea el almacenamiento, la preferencia simplemente no se recuerda.

Esto es deliberadamente local a cada dispositivo: no viaja por el relay ni necesita cuentas.

## 7. Mando responsive

El móvil tiene dos diseños. En vertical caben el código, el estado, el selector, el panel, los nueve punteros y el botón de automático. En horizontal solo queda el panel a pantalla completa y un botón para alternar entre joystick y trackpad.

`TouchPad` usa Pointer Events con `setPointerCapture` para que el gesto no se pierda al salir del panel. En joystick envía un `move` por frame con `requestAnimationFrame`; en trackpad envía la posición normalizada del punto tocado y un `targetRelease` al levantar el dedo.

## 8. Pruebas

Vitest cubre la lógica pura, el registro de punteros, las reconexiones de tele y móvil y el Worker/DO. La configuración de cobertura se aplica a `src/core` con un umbral del 85 %. Los tests se ejecutan manualmente al validar el comportamiento, según `AGENTS.md`.
