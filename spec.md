# Cat Pounce: especificación

## 1. Objetivo

Webapp que muestra un puntero sobre fondo negro para que mis gatos lo persigan en el proyector de casa. Se controla con el teclado/mando desde el navegador o con un móvil (mando web).

## 2. Alcance

**v1 (entregado):** fondo negro, biblioteca de 9 punteros, orientación según el movimiento, control por teclado/mando de TV, control desde el móvil (joystick y trackpad), modo automático, emparejamiento por QR y relay WebSocket con Durable Objects.

**Fuera de v1:** sonidos, subida de punteros propios, cuentas, estadísticas y empaquetado nativo.

## 3. Stack

- Node 24, pnpm, React, TypeScript (strict) y Vite
- Tailwind CSS (solo para el panel del móvil; el canvas de la tele no lo usa)
- Canvas 2D para el puntero (sin librerías de animación)
- Cloudflare Workers y Durable Objects para el relay WebSocket
- Vitest para la lógica pura, conexiones y worker (tests escritos en la tarea 12)

## 4. Estructura

```
index.html          # app de la tele
remote.html         # mando web para el móvil
src/tv/             # canvas, bucle, entrada del mando
src/remote/         # panel táctil
src/pointers/       # un archivo por puntero, registro y preferencia guardada
src/core/           # movimiento, orientación, protocolo (sin DOM)
worker/             # relay WebSocket
```

## 5. Contratos

```ts
interface Pointer {
  id: string;
  name: string;
  rotates: boolean;
  // dibuja centrado en (0,0) y mirando a la derecha, visto desde arriba
  draw(ctx: CanvasRenderingContext2D, time: number, speed: number): void;
}

type RemoteMessage =
  | { type: 'move'; dx: number; dy: number } // joystick, componentes -1..1
  | { type: 'pointer'; id: string }
  | { type: 'auto'; enabled: boolean }
  | { type: 'target'; x: number; y: number } // posición normalizada en la pantalla (0..1)
  | { type: 'targetRelease' }; // el dedo se levanta del trackpad
```

## 6. Comportamiento

**Movimiento**

- Posición independiente de la resolución y basada en delta de tiempo.
- El puntero nunca sale de la pantalla.
- Flechas mantenidas: aceleración e inercia, con velocidad máxima.

**Orientación**

- Ángulo con `atan2` de la velocidad, con giro suave por el camino corto.
- Por debajo de un umbral de velocidad, conserva el último ángulo.

**Mando**

| Tecla                    | Acción                                     |
| ------------------------ | ------------------------------------------ |
| Flechas                  | Mover                                      |
| Centro (pulsación corta) | Siguiente puntero                          |
| Centro (pulsación larga) | Activar o desactivar modo automático       |
| Play/Pausa               | Mostrar u ocultar código de emparejamiento |

`Atrás` para salir se contempló en el spec inicial pero no se implementó: la app se ejecuta en el navegador/proyector y es ese entorno el que gestiona la salida.

**Móvil: joystick y trackpad**

- Joystick (por defecto): toca y arrastra para indicar dirección y velocidad, como hasta ahora.
- Trackpad: el panel representa la pantalla completa de la tele; al tocar un punto se envía su posición normalizada y el puntero se desplaza suavemente hasta allí. Al levantar el dedo se queda en el último punto.
- El modo se cambia manualmente en el móvil (en vertical con el selector y en horizontal con el botón superior).
- En horizontal, el móvil muestra solo el control (joystick o trackpad) a pantalla completa.
- El último puntero elegido se guarda en `localStorage` (`src/pointers/storage.ts`) y se recupera al recargar tanto en la tele como en el móvil.

**Modo automático:** alterna paradas, acelerones, cambios de rumbo y escondites breves por un borde. Cualquier entrada manual lo desactiva.

**Emparejamiento**

- La tele genera un código aleatorio de 6 caracteres y muestra un QR a `remote.html?room=CODIGO`.
- El código se oculta al conectar un móvil.
- El relay solo reenvía mensajes entre los miembros de una sala, valida su formato y limita cada sala a una tele y un móvil.
- El móvil envía como máximo un `move` por frame y reconecta si se corta.
- Sin sala, el panel del móvil queda desactivado. Con sala pero sin relay, la interfaz sigue visible y reintenta la conexión, aunque no puede controlar la tele hasta que se restablece.
- Las salas se cierran solas: si se va un extremo, el compañero se cierra tras 5 s; si no hay actividad durante 30 min, el Durable Object cierra las conexiones y borra su estado.

## 7. Tareas

Hacer en orden, una por sesión, con commit al terminar cada una. **Estado actual: tareas 1-12 implementadas**; los tests de la tarea 12 están escritos y los ejecuta el usuario cuando valida el comportamiento.

| #   | Tarea                                                                        | Hecho cuando                                                                              |
| --- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | Base del proyecto                                                            | `pnpm install` y `pnpm build` pasan                                                       |
| 2   | Canvas negro a pantalla completa con punto láser y bucle                     | El punto se ve y escala al redimensionar                                                  |
| 3   | `core/movement`                                                              | Aceleración, inercia y límites correctos                                                  |
| 4   | Entrada por teclado                                                          | Las flechas mueven el punto en el navegador                                               |
| 5   | `core/orientation`                                                           | Giro suave, sin saltos entre -180° y 180°                                                 |
| 6   | Registro y 9 punteros: láser, pez, pez 2, ratón, mosca, lagartija, serpiente, araña y manta raya | Se cambian con el centro y miran hacia donde van                          |
| 7   | Modo automático                                                              | Funciona 5 minutos sin salirse ni quedarse quieto más de 3 s                              |
| 8   | Worker y Durable Object                                                      | Dos clientes en una sala se comunican; la sala se cierra por inactividad                  |
| 9   | `remote.html`: joystick, trackpad, selector y modo automático                | Mueve el punto desde el móvil                                                             |
| 10  | QR, emparejamiento y reconexión                                              | La tele y el móvil se emparejan y recuperan la conexión si se corta                       |
| 11  | Despliegue del Worker y mando web                                            | El mando funciona desde un móvil real contra la app ejecutada en el navegador del PC      |
| 12  | Tests de lógica pura, conexiones y worker                                    | Tests escritos; `pnpm test` lo ejecuta el usuario al validar                              |

**Reglas adicionales:**

- No añadir dependencias fuera de este documento sin preguntar.
- La lógica de `src/core` no toca el DOM.
- Los tests de la tarea 12 ya están escritos; no ejecutarlos salvo petición explícita del usuario.

## 8. Reglas para el agente

- No añadir dependencias fuera de este documento sin preguntar.
- La lógica de `src/core` no toca el DOM.
- Los tests de la tarea 12 ya están escritos; no ejecutarlos salvo petición explícita del usuario.
