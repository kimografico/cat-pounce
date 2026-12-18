import { useEffect, useRef } from 'react';
import { createMovementState, stepMovement, type Vector } from '../core/movement';
import { stepOrientation } from '../core/orientation';
import { pointers, type Pointer } from '../pointers';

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

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
    const pressed = new Set<string>();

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
    };

    const releaseCenter = (event: KeyboardEvent) => {
      if (centerDownAt === null) return;
      event.preventDefault();

      const heldFor = event.timeStamp - centerDownAt;
      centerDownAt = null;

      if (heldFor < LONG_PRESS_MS) {
        // Pulsación corta: siguiente puntero.
        pointerIndex = (pointerIndex + 1) % pointers.length;
      }
      // La pulsación larga se usará en la tarea 7 (modo automático).
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (ARROW_KEYS.has(event.key)) {
        event.preventDefault();
        pressed.add(event.key);
        return;
      }

      if (CENTER_KEYS.has(event.key) && centerDownAt === null) {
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
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleBlur();
        lastTime = null;
      }
    };

    const draw = (time: number) => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dt = lastTime === null ? 0 : (time - lastTime) / 1000;
      lastTime = time;

      movement = stepMovement(movement, readDirection(pressed), dt, { width, height });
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
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  return <canvas ref={canvasRef} className="block h-full w-full bg-black" />;
}
