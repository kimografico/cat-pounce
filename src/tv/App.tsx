import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { clampToBottomThird, createAutoState, stepAuto, type AutoState } from '../core/auto';
import {
  createMovementState,
  DEFAULT_EDGE_PADDING,
  DEFAULT_MOVEMENT_CONFIG,
  stepMovement,
  type MovementState,
  type Vector,
} from '../core/movement';
import { stepOrientation } from '../core/orientation';
import { createRoomCode, normalizeRoomCode } from '../core/protocol';
import { pointers, type Pointer } from '../pointers';
import { loadPointerId, savePointerId } from '../pointers/storage';
import { createTvRelayConnection, type TvConnectionStatus } from './relay';

const CENTER_KEYS = new Set(['Enter', ' ']);
const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const PLAY_PAUSE_KEYS = new Set([
  'MediaPlayPause',
  'Play',
  'Pause',
  'MediaPlay',
  'MediaPause',
  'p',
  'P',
]);
const LONG_PRESS_MS = 600;
/** Velocidad del trackpad por píxel de distancia al objetivo. */
const TARGET_SPEED_FACTOR = 7;
/** Distancia (px) en la que se considera que el puntero llegó al objetivo. */
const TARGET_ARRIVAL_DISTANCE = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function resolveEdgePadding(bounds: { width: number; height: number }, edgePadding: number): number {
  const maxPadding = Math.min(bounds.width, bounds.height) / 2;
  return clamp(edgePadding, 0, Math.max(0, maxPadding));
}

function clampToBounds(
  position: Vector,
  bounds: { width: number; height: number },
  edgePadding = DEFAULT_EDGE_PADDING,
): Vector {
  const padding = resolveEdgePadding(bounds, edgePadding);
  const minX = padding;
  const maxX = Math.max(padding, bounds.width - padding);
  const minY = padding;
  const maxY = Math.max(padding, bounds.height - padding);
  return {
    x: clamp(position.x, minX, maxX),
    y: clamp(position.y, minY, maxY),
  };
}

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

/**
 * Acerca el puntero al punto tocado en el trackpad con una velocidad
 * proporcional a la distancia restante, sin inercia al llegar.
 */
function stepTowardsTarget(
  state: MovementState,
  target: Vector,
  dt: number,
  bounds: { width: number; height: number },
): MovementState {
  if (dt <= 0) {
    return state;
  }

  const stepDt = Math.min(dt, 0.05);
  const clampedTarget = clampToBounds(target, bounds);
  const dx = clampedTarget.x - state.position.x;
  const dy = clampedTarget.y - state.position.y;
  const distance = Math.hypot(dx, dy);

  if (distance <= TARGET_ARRIVAL_DISTANCE) {
    return { position: clampedTarget, velocity: { x: 0, y: 0 } };
  }

  const speed = Math.min(DEFAULT_MOVEMENT_CONFIG.maxSpeed, distance * TARGET_SPEED_FACTOR);
  const nx = dx / distance;
  const ny = dy / distance;

  let velocityX = nx * speed;
  let velocityY = ny * speed;
  let x = state.position.x + velocityX * stepDt;
  let y = state.position.y + velocityY * stepDt;

  if (distance - speed * stepDt <= TARGET_ARRIVAL_DISTANCE) {
    x = clampedTarget.x;
    y = clampedTarget.y;
    velocityX = 0;
    velocityY = 0;
  }

  const clampedPosition = clampToBounds({ x, y }, bounds);
  if (clampedPosition.x !== x) {
    velocityX = 0;
  }
  if (clampedPosition.y !== y) {
    velocityY = 0;
  }

  return {
    position: clampedPosition,
    velocity: { x: velocityX, y: velocityY },
  };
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
  const fromUrl = normalizeRoomCode(params.get('room') ?? '');
  return fromUrl || createRoomCode();
}

function isPlaceholderUrl(value: string): boolean {
  return /TU-DOMINIO|TU-SUBDOMINIO|example\.com/i.test(value);
}

function isLocalHostName(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function buildRemoteUrl(room: string): string {
  const configured = (import.meta.env.VITE_REMOTE_URL as string | undefined)?.trim();
  if (configured && !isPlaceholderUrl(configured)) {
    const url = new URL(configured);
    url.searchParams.set('room', room);
    return url.toString();
  }

  // Si el relay está configurado como URL pública, el mando se sirve desde ese mismo host.
  const relay = (import.meta.env.VITE_RELAY_URL as string | undefined)?.trim();
  if (relay && !isPlaceholderUrl(relay)) {
    try {
      const relayUrl = new URL(relay);
      if (!isLocalHostName(relayUrl.hostname)) {
        const url = new URL(relayUrl.toString());
        url.protocol = relayUrl.protocol === 'wss:' ? 'https:' : 'http:';
        url.pathname = '/remote.html';
        url.search = '';
        url.searchParams.set('room', room);
        return url.toString();
      }
    } catch {
      // Si la URL de relay no es válida, se usa el fallback local.
    }
  }

  // Fallback útil en desarrollo/local: sirve remote.html desde el mismo origen.
  const url = new URL(window.location.href);
  url.pathname = url.pathname.replace(/index\.html$/, '').replace(/\/$/, '') + '/remote.html';
  url.search = '';
  url.searchParams.set('room', room);
  return url.toString();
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
  const [showPairing, setShowPairing] = useState(true);
  const [remoteUrl, setRemoteUrl] = useState(() => buildRemoteUrl(room));
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', room);
    window.history.replaceState(null, '', url);
  }, [room]);

  useEffect(() => {
    // Al conectar un móvil, ocultamos el código para no tapar el juego.
    if (peerConnected) {
      setShowPairing(false);
    }
  }, [peerConnected]);

  useEffect(() => {
    const nextRemoteUrl = buildRemoteUrl(room);
    setRemoteUrl(nextRemoteUrl);

    if (!showPairing || peerConnected) {
      setQrDataUrl(null);
      return;
    }

    let cancelled = false;
    void QRCode.toDataURL(nextRemoteUrl, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#ffffff', light: '#00000000' },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [room, showPairing, peerConnected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    let frameId = 0;
    let lastTime: number | null = null;
    let movement = createMovementState(window.innerWidth / 2, window.innerHeight / 2);
    let angle = 0;
    const savedPointerId = loadPointerId();
    const savedPointerIndex = savedPointerId ? pointers.findIndex((p) => p.id === savedPointerId) : -1;
    let pointerIndex = savedPointerIndex >= 0 ? savedPointerIndex : 0;
    let centerDownAt: number | null = null;
    let autoEnabled = false;
    let autoState: AutoState | null = null;
    const pressed = new Set<string>();
    // Entrada remota recibida por WebSocket (ya normalizada, -1..1).
    let remoteInput: Vector = { x: 0, y: 0 };
    // Objetivo del modo trackpad (posición en píxeles). null cuando no está activo.
    let targetPosition: Vector | null = null;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = window.innerWidth;
      const height = window.innerHeight;

      if (targetPosition) {
        targetPosition = clampToBounds(targetPosition, { width, height });
      }

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Dibujamos en coordenadas CSS; el escalado DPR se aplica aquí.
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Mantiene el punto dentro si la ventana se hace más pequeña.
      movement = {
        ...movement,
        position: clampToBounds(movement.position, { width, height }),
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
      const selected = pointers[pointerIndex];
      if (selected) {
        savePointerId(selected.id);
      }
    };

    const selectPointerById = (id: string) => {
      const index = pointers.findIndex((pointer) => pointer.id === id);
      if (index >= 0) {
        pointerIndex = index;
        savePointerId(id);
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

    const togglePairing = () => {
      // Play/Pausa muestra u oculta el código de emparejamiento.
      setShowPairing((value) => !value);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (ARROW_KEYS.has(event.key)) {
        event.preventDefault();
        // Cualquier entrada manual desactiva el modo automático y el trackpad.
        if (autoEnabled) {
          disableAuto();
        }
        targetPosition = null;
        pressed.add(event.key);
        return;
      }

      if (PLAY_PAUSE_KEYS.has(event.key)) {
        event.preventDefault();
        if (!event.repeat) {
          togglePairing();
        }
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
      targetPosition = null;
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
              targetPosition = null;
            }
          },
          onPeerChange: (event) => {
            setPeerConnected(event === 'joined');
            if (event === 'left') {
              remoteInput = { x: 0, y: 0 };
              targetPosition = null;
            }
          },
          onMessage: (message) => {
            switch (message.type) {
              case 'move':
                if (autoEnabled) {
                  disableAuto();
                }
                // Un movimiento de joystick cancela el objetivo del trackpad.
                targetPosition = null;
                remoteInput = {
                  x: Math.max(-1, Math.min(1, message.dx)),
                  y: Math.max(-1, Math.min(1, message.dy)),
                };
                break;
              case 'target':
                if (autoEnabled) {
                  disableAuto();
                }
                // El trackpad envía una posición normalizada (0..1) de la pantalla.
                targetPosition = clampToBounds(
                  {
                    x: message.x * window.innerWidth,
                    y: message.y * window.innerHeight,
                  },
                  { width: window.innerWidth, height: window.innerHeight },
                );
                remoteInput = { x: 0, y: 0 };
                break;
              case 'targetRelease':
                // Al levantar el dedo, el puntero se queda donde está (la inercia se apaga).
                targetPosition = null;
                remoteInput = { x: 0, y: 0 };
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
                targetPosition = null;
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
      const keyboardActive = hasDirection(keyboardInput);
      const targetActive = targetPosition !== null && !keyboardActive;
      // El mando físico tiene prioridad sobre el móvil si se usan a la vez.
      const manualInput = keyboardActive ? keyboardInput : remoteInput;

      if (autoEnabled && (keyboardActive || targetActive || hasDirection(manualInput))) {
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

      const bounds = { width, height };
      movement =
        targetActive && targetPosition
          ? stepTowardsTarget(movement, targetPosition, dt, bounds)
          : stepMovement(movement, input, dt, bounds);

      // Seguridad extra: el modo automático nunca sale del tercio inferior.
      if (autoEnabled) {
        const clamped = clampToBottomThird(movement.position, { width, height });
        if (clamped.x !== movement.position.x || clamped.y !== movement.position.y) {
          movement = {
            ...movement,
            position: clamped,
            velocity: {
              x: clamped.x !== movement.position.x ? 0 : movement.velocity.x,
              y: clamped.y !== movement.position.y ? Math.max(0, movement.velocity.y) : movement.velocity.y,
            },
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

      {room && showPairing && !peerConnected ? (
        <div className="pointer-events-none absolute bottom-6 left-6 max-w-sm rounded-2xl bg-black/70 p-5 text-white ring-1 ring-white/15 backdrop-blur-sm">
          <p className="text-xs tracking-[0.25em] text-white/60 uppercase">Conectar móvil</p>
          <p className="mt-2 text-4xl font-semibold tracking-[0.25em]">{room}</p>
          <p className="mt-3 text-sm leading-5 text-white/75">
            Escanea el QR o abre el mando y escribe el código.
          </p>
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Código QR para abrir el mando"
              width={180}
              height={180}
              className="mt-4 h-[180px] w-[180px] rounded-lg bg-black/20"
            />
          ) : null}
          <p className="mt-4 break-all text-xs text-white/55">{remoteUrl}</p>
          <p className="mt-3 text-xs text-white/45">
            Play/Pausa: mostrar u ocultar · El código se oculta al conectar
          </p>
        </div>
      ) : null}

      {room && !peerConnected && !showPairing ? (
        <div className="pointer-events-none absolute bottom-6 left-6 rounded-lg bg-black/55 px-3 py-2 font-mono text-xs text-white/70">
          <div>Sala: {room}</div>
          <div>Play/Pausa: mostrar código</div>
        </div>
      ) : null}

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
