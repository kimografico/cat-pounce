# Cat Pounce: especificación

## 1. Objetivo

App para Chromecast HD con Google TV (Android 14), proyectada, que muestra un puntero sobre fondo negro para que una gata lo persiga. Se controla con el mando o con un móvil Android.

## 2. Alcance

**v1:** fondo negro, biblioteca de punteros, orientación según el movimiento, control por mando, control desde el móvil y modo automático.

**Fuera de v1:** sonidos, subida de punteros propios, cuentas, estadísticas y publicación en Play Store.

## 3. Stack

- Node 24, pnpm, React, TypeScript (strict) y Vite
- Tailwind CSS (solo para el panel del móvil; el canvas de la tele no lo usa)
- Canvas 2D para el puntero (sin librerías de animación)
- Capacitor (Android) para la app de la tele
- Cloudflare Workers y Durable Objects para el relay WebSocket
- Vitest para la lógica pura (los tests se escriben al final, ver tarea 13)

## 4. Estructura

```
index.html          # app de la tele
remote.html         # mando web para el móvil
src/tv/             # canvas, bucle, entrada del mando
src/remote/         # panel táctil
src/pointers/       # un archivo por puntero + registro
src/core/           # movimiento, orientación, protocolo (sin DOM)
worker/             # relay WebSocket
android/            # generado por Capacitor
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
  | { type: 'move'; dx: number; dy: number } // fracción del ancho de pantalla
  | { type: 'pointer'; id: string }
  | { type: 'auto'; enabled: boolean };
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
| Atrás                    | Salir                                      |

**Modo automático:** alterna paradas, acelerones, cambios de rumbo y escondites breves por un borde. Cualquier entrada manual lo desactiva.

**Emparejamiento**

- La tele genera un código aleatorio de 6 caracteres y muestra un QR a `remote.html?room=CODIGO`.
- El código se oculta al conectar un móvil.
- El relay solo reenvía mensajes entre los miembros de una sala, valida su formato y limita cada sala a una tele y un móvil.
- El móvil envía como máximo un `move` por frame y reconecta si se corta.
- Sin conexión, el mando sigue funcionando.

## 7. Android TV

- `intent-filter` con `LEANBACK_LAUNCHER` y `android:banner` (320×180).
- `android.software.leanback` y `android.hardware.touchscreen` con `required="false"`.
- Orientación horizontal, pantalla completa y pantalla siempre encendida.

## 8. Tareas

Hacer en orden, una por sesión, con commit al terminar cada una.

| #   | Tarea                                                                                       | Hecho cuando                                                                       |
| --- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 1   | Base del proyecto: `index.html` y `src/main.tsx` mínimos sobre la configuración ya incluida | `pnpm install` y `pnpm build` pasan                                                |
| 2   | Canvas negro a pantalla completa con punto láser y bucle                                    | El punto se ve y escala al redimensionar                                           |
| 3   | `core/movement`                                                                             | Aceleración, inercia y límites correctos                                           |
| 4   | Entrada por teclado                                                                         | Las flechas mueven el punto en el PC                                               |
| 5   | `cap add android` + manifest de TV (Capacitor ya está instalado)                            | El APK se abre desde el launcher                                                   |
| 6   | Verificar teclas reales del mando                                                           | Todas las de la tabla llegan a la app; si alguna no, se resuelve en `MainActivity` |
| 7   | `core/orientation`                                                                          | Giro suave, sin saltos entre -180° y 180°                                          |
| 8   | Registro y punteros: láser, pez, ratón, mosca, lagartija                                    | Se cambian con el centro y miran hacia donde van                                   |
| 9   | Modo automático                                                                             | Funciona 5 minutos sin salirse ni quedarse quieto más de 3 s                       |
| 10  | Worker y Durable Object                                                                     | Dos clientes en una sala se comunican                                              |
| 11  | `remote.html`: panel táctil, selector y modo automático                                     | Mueve el punto desde el móvil                                                      |
| 12  | QR, emparejamiento y despliegue                                                             | Funciona con la tele y el móvil reales                                             |
| 13  | Tests de `src/core` (solo cuando el usuario haya validado el comportamiento)                | `pnpm test` pasa                                                                   |

## 9. Reglas para el agente

- No añadir dependencias fuera de este documento sin preguntar.
- La lógica de `src/core` no toca el DOM.
- No escribas ni ejecutes tests durante las tareas 1 a 12. Se hacen al final (tarea 13), cuando el usuario lo pida.
- Usar las versiones estables actuales y consultar la documentación de Capacitor antes de configurarlo.
