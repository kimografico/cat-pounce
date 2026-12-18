import { useEffect, useRef, useState } from 'react';
import { clampToBottomThird, createAutoState, stepAuto, type AutoState } from '../core/auto';
import { createMovementState, stepMovement, type Vector } from '../core/movement';
import { stepOrientation } from '../core/orientation';
import { normalizeRoomCode } from '../core/protocol';
import { pointers, type Pointer } from '../pointers';
import { createTvRelayConnection, type TvConnectionStatus } from './relay';

const CENTER_KEYS = new Set(['Enter', ' ']);
const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const LONG_PRESS_MS = 600;

function readDirection(pressed: ReadonlySet<string>): Vector {
  const x = (pressed.has('ArrowRight') ? 1 : 0) - (pressed.has('ArrowLeft') ? 1 : 0);
  const y = (pressed.has('ArrowDown') ? 1 : 0) - (pressed.has('ArrowUp') ? 1 : 0);
  const length = Math.hypot(x, y);

  if (length === 0) {
    return { x: 0, y: 0 };
  }

  // Normaliza para que la diagonal no sea más rápida.
  return { x: x / length, y: y / length };
}

function hasDirection(direction: Vector): boolean {
  return direction.x !== 0 || direction.y !== 0;
}

function drawPointer(
  context: CanvasRenderingContext2D,
  pointer: Pointer,
  position: Vector,
  angle: number,
  time: number,
  speed: number,
) {
  context.save();
  context.translate(position.x, position.y);
  if (pointer.rotates) {
    context.rotate(angle);
  }
  pointer.draw(context, time, speed);
  context.restore();
}

function roomFromLocation(): string {
  const params = new URLSearchParams(window.location.search);
  return normalizeRoomCode(params.get('room') ?? '');
}

function connectionLabel(status: TvConnectionStatus): string {
  switch (status) {
    case 'idle':
      return 'sin sala';
    case 'connecting':
      return 'conectando...';
    case 'connected':
      return 'conectado';
    case 'reconnecting':
      return 'reconectando...';
    case 'error':
      return 'error';
  }
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [room] = useState(roomFromLocation);
  const [connectionStatus, setConnectionStatus] = useState<TvConnectionStatus>(room ? 'connecting' : 'idle');
  const [peerConnected, setPeerConnected] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    let frameId = 0;
    let lastTime: number | null = null;
    let movement = createMovementState(window.innerWidth / 2, window.innerHeight / 2);
    let angle = 0;
    let pointerIndex = 0;
    let centerDownAt: number | null = null;
    let autoEnabled = false;
    let autoState: AutoState | null = null;
    const pressed = new Set<string>();
    // Entrada remota recibida por WebSocket (ya normalizada, -1..1).
    let remoteInput: Vector = { x: 0, y: 0 };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = window.innerWidth;
      const height = window.innerHeight;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Dibujamos en coordenadas CSS; el escalado DPR se aplica aquí.
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Mantiene el punto dentro si la ventana se hace más pequeña.
      movement = {
        ...movement,
        position: {
          x: Math.min(movement.position.x, width),
          y: Math.min(movement.position.y, height),
        },
      };

      if (autoEnabled) {
        movement = {
          ...movement,
          position: clampToBottomThird(movement.position, { width, height }),
        };
      }
    };

    const disableAuto = () => {
      autoEnabled = false;
      autoState = null;
    };

    const enableAuto = () => {
      const bounds = { width: window.innerWidth, height: window.innerHeight };
      autoEnabled = true;
      // Arranca en el tercio inferior para cumplir la restricción del modo automático.
      movement = {
        ...movement,
        position: clampToBottomThird(movement.position, bounds),
        velocity: { x: 0, y: 0 },
      };
      autoState = createAutoState(bounds);
    };

    const toggleAuto = () => {
      if (autoEnabled) {
        disableAuto();
      } else {
        enableAuto();
      }
    };

    const selectNextPointer = () => {
      pointerIndex = (pointerIndex + 1) % pointers.length;
    };

    const selectPointerById = (id: string) => {
      const index = pointers.findIndex((pointer) => pointer.id === id);
      if (index >= 0) {
        pointerIndex = index;
      }
    };

    const releaseCenter = (event: KeyboardEvent) => {
      if (centerDownAt === null) return;
      event.preventDefault();

      const heldFor = event.timeStamp - centerDownAt;
      centerDownAt = null;

      if (heldFor >= LONG_PRESS_MS) {
        toggleAuto();
        return;
      }

      // Cualquier entrada manual desactiva el modo automático.
      if (autoEnabled) {
        disableAuto();
      }

      // Pulsación corta: siguiente puntero.
      selectNextPointer();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (ARROW_KEYS.has(event.key)) {
        event.preventDefault();
        // Cualquier entrada manual desactiva el modo automático.
        if (autoEnabled) {
          disableAuto();
        }
        pressed.add(event.key);
        return;
      }

      if (CENTER_KEYS.has(event.key) && !event.repeat && centerDownAt === null) {
        event.preventDefault();
        centerDownAt = event.timeStamp;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (ARROW_KEYS.has(event.key)) {
        event.preventDefault();
        pressed.delete(event.key);
        return;
      }

      if (CENTER_KEYS.has(event.key)) {
        releaseCenter(event);
      }
    };

    const handleBlur = () => {
      pressed.clear();
      centerDownAt = null;
      remoteInput = { x: 0, y: 0 };
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleBlur();
        lastTime = null;
      }
    };

    const relay = room
      ? createTvRelayConnection({
          room,
          onStatusChange: (status) => {
            setConnectionStatus(status);
            if (status !== 'connected') {
              setPeerConnected(false);
              // Si se pierde la conexión, evita que el puntero siga "empujado".
              remoteInput = { x: 0, y: 0 };
            }
          },
          onPeerChange: (event) => {
            setPeerConnected(event === 'joined');
            if (event === 'left') {
              remoteInput = { x: 0, y: 0 };
            }
          },
          onMessage: (message) => {
            switch (message.type) {
              case 'move':
                if (autoEnabled) {
                  disableAuto();
                }
                remoteInput = {
                  x: Math.max(-1, Math.min(1, message.dx)),
                  y: Math.max(-1, Math.min(1, message.dy)),
                };
                break;
              case 'pointer':
                if (autoEnabled) {
                  disableAuto();
                }
                selectPointerById(message.id);
                break;
              case 'auto':
                if (message.enabled) {
                  enableAuto();
                } else {
                  disableAuto();
                }
                remoteInput = { x: 0, y: 0 };
                break;
            }
          },
        })
      : null;

    relay?.connect();

    const draw = (time: number) => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dt = lastTime === null ? 0 : (time - lastTime) / 1000;
      lastTime = time;

      const keyboardInput = readDirection(pressed);
      // El mando físico tiene prioridad sobre el móvil si se usan a la vez.
      const manualInput = hasDirection(keyboardInput) ? keyboardInput : remoteInput;

      if (autoEnabled && hasDirection(manualInput)) {
        // Cualquier entrada manual desactiva el modo automático.
        disableAuto();
      }

      let input = manualInput;

      if (autoEnabled) {
        const bounds = { width, height };
        const baseState = autoState ?? createAutoState(bounds);
        const result = stepAuto(baseState, movement.position, dt, bounds);
        autoState = result.state;
        input = result.input;
      }

      movement = stepMovement(movement, input, dt, { width, height });

      // Seguridad extra: el modo automático nunca sale del tercio inferior.
      if (autoEnabled) {
        const minY = height * (2 / 3);
        if (movement.position.y < minY) {
          movement = {
            ...movement,
            position: { ...movement.position, y: minY },
            velocity: { ...movement.velocity, y: Math.max(0, movement.velocity.y) },
          };
        }
      }

      angle = stepOrientation(angle, movement.velocity, dt);
      const speed = Math.hypot(movement.velocity.x, movement.velocity.y);

      context.clearRect(0, 0, width, height);
      context.fillStyle = '#000';
      context.fillRect(0, 0, width, height);

      drawPointer(context, pointers[pointerIndex] ?? pointers[0]!, movement.position, angle, time / 1000, speed);

      frameId = window.requestAnimationFrame(draw);
    };

    resize();
    frameId = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      relay?.close();
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.cancelAnimationFrame(frameId);
    };
  }, [room]);

  return (
    <div className="relative h-full w-full bg-black">
      <canvas ref={canvasRef} className="block h-full w-full bg-black" />
      {room ? (
        <div className="pointer-events-none absolute top-4 left-4 rounded-lg bg-black/55 px-3 py-2 font-mono text-xs text-white/80">
          <div>Sala: {room}</div>
          <div>Relay: {connectionLabel(connectionStatus)}</div>
          <div>Móvil: {peerConnected ? 'conectado' : 'esperando'}</div>
        </div>
      ) : null}
    </div>
  );
}
