import { useEffect, useRef, useState } from 'react';

interface TouchPadProps {
  onMove: (dx: number, dy: number) => void;
  /** Envía una posición normalizada (0..1) del panel. Solo en modo trackpad. */
  onTarget?: (x: number, y: number) => void;
  /** Se llama al levantar el dedo en modo trackpad. */
  onRelease?: () => void;
  disabled?: boolean;
  /** 'joystick' = dirección relativa; 'trackpad' = posición absoluta en la pantalla. */
  mode?: 'joystick' | 'trackpad';
  /** Clase extra para ajustar el tamaño según el diseño. */
  className?: string;
}

/** Distancia máxima (en px) que representa la velocidad máxima. */
const MAX_DISTANCE = 56;
/** Zona muerta para evitar movimientos accidentales. */
const DEAD_ZONE = 6;

interface PadState {
  active: boolean;
  centerX: number;
  centerY: number;
  knobX: number;
  knobY: number;
}

interface TrackpadState {
  active: boolean;
  x: number;
  y: number;
}

const IDLE_PAD: PadState = {
  active: false,
  centerX: 0,
  centerY: 0,
  knobX: 0,
  knobY: 0,
};

const IDLE_TRACKPAD: TrackpadState = { active: false, x: 0, y: 0 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function TouchPad({
  onMove,
  onTarget,
  onRelease,
  disabled = false,
  mode = 'joystick',
  className = '',
}: TouchPadProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);
  const moveRef = useRef({ dx: 0, dy: 0 });
  const [padState, setPadState] = useState<PadState>(IDLE_PAD);
  const [trackpadState, setTrackpadState] = useState<TrackpadState>(IDLE_TRACKPAD);

  const onMoveRef = useRef(onMove);
  const onTargetRef = useRef(onTarget);
  const onReleaseRef = useRef(onRelease);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  useEffect(() => {
    onTargetRef.current = onTarget;
  }, [onTarget]);

  useEffect(() => {
    onReleaseRef.current = onRelease;
  }, [onRelease]);

  // Al cambiar de modo, suelta cualquier gesto en curso.
  useEffect(() => {
    pointerIdRef.current = null;
    moveRef.current = { dx: 0, dy: 0 };
    setPadState(IDLE_PAD);
    setTrackpadState(IDLE_TRACKPAD);
  }, [mode]);

  // En modo joystick se envía la dirección en cada frame (como antes).
  useEffect(() => {
    if (disabled || mode !== 'joystick') return;

    const tick = () => {
      const { dx, dy } = moveRef.current;
      if (pointerIdRef.current !== null || dx !== 0 || dy !== 0) {
        onMoveRef.current(dx, dy);
      }
      frameRef.current = window.requestAnimationFrame(tick);
    };

    frameRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
      frameRef.current = null;
    };
  }, [disabled, mode]);

  const stopJoystick = () => {
    pointerIdRef.current = null;
    moveRef.current = { dx: 0, dy: 0 };
    setPadState(IDLE_PAD);
    onMoveRef.current(0, 0);
  };

  const stopTrackpad = () => {
    pointerIdRef.current = null;
    setTrackpadState(IDLE_TRACKPAD);
    onReleaseRef.current?.();
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;

    const rect = pad.getBoundingClientRect();
    const centerX = padState.active ? padState.centerX : clientX - rect.left;
    const centerY = padState.active ? padState.centerY : clientY - rect.top;

    const rawDx = clientX - rect.left - centerX;
    const rawDy = clientY - rect.top - centerY;
    const distance = Math.hypot(rawDx, rawDy);

    if (distance < DEAD_ZONE) {
      moveRef.current = { dx: 0, dy: 0 };
      setPadState({ active: true, centerX, centerY, knobX: 0, knobY: 0 });
      return;
    }

    const limitedDistance = Math.min(distance, MAX_DISTANCE);
    const nx = rawDx / distance;
    const ny = rawDy / distance;
    const magnitude = limitedDistance / MAX_DISTANCE;

    moveRef.current = { dx: nx * magnitude, dy: ny * magnitude };
    setPadState({
      active: true,
      centerX,
      centerY,
      knobX: nx * limitedDistance,
      knobY: ny * limitedDistance,
    });
  };

  const updateTrackpad = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;

    const rect = pad.getBoundingClientRect();
    const x = clamp((clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((clientY - rect.top) / rect.height, 0, 1);

    setTrackpadState({ active: true, x, y });
    onTargetRef.current?.(x, y);
  };

  const isTrackpad = mode === 'trackpad';

  return (
    <div
      ref={padRef}
      className={`relative touch-none select-none rounded-2xl border ${
        disabled
          ? 'border-white/5 bg-zinc-950/60 text-zinc-600'
          : isTrackpad
            ? 'border-sky-400/20 bg-[radial-gradient(circle_at_center,_rgba(56,189,248,0.12),_rgba(24,24,27,0.2)_55%,_rgba(9,9,11,1)_100%)]'
            : 'border-emerald-400/20 bg-[radial-gradient(circle_at_center,_rgba(52,211,153,0.18),_rgba(24,24,27,0.2)_55%,_rgba(9,9,11,1)_100%)]'
      } ${className}`}
      onPointerDown={(event) => {
        if (disabled) return;
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);

        if (isTrackpad) {
          updateTrackpad(event.clientX, event.clientY);
          return;
        }

        const pad = padRef.current;
        if (!pad) return;
        const rect = pad.getBoundingClientRect();
        const centerX = clamp(event.clientX - rect.left, 56, rect.width - 56);
        const centerY = clamp(event.clientY - rect.top, 56, rect.height - 56);
        moveRef.current = { dx: 0, dy: 0 };
        setPadState({ active: true, centerX, centerY, knobX: 0, knobY: 0 });
      }}
      onPointerMove={(event) => {
        if (disabled) return;
        if (pointerIdRef.current !== event.pointerId) return;
        if (isTrackpad) {
          updateTrackpad(event.clientX, event.clientY);
        } else {
          updateJoystick(event.clientX, event.clientY);
        }
      }}
      onPointerUp={(event) => {
        if (pointerIdRef.current !== event.pointerId) return;
        if (isTrackpad) {
          stopTrackpad();
        } else {
          stopJoystick();
        }
      }}
      onPointerCancel={(event) => {
        if (pointerIdRef.current !== event.pointerId) return;
        if (isTrackpad) {
          stopTrackpad();
        } else {
          stopJoystick();
        }
      }}
      onLostPointerCapture={() => {
        if (pointerIdRef.current === null) return;
        if (isTrackpad) {
          stopTrackpad();
        } else {
          stopJoystick();
        }
      }}
      role="application"
      aria-label={isTrackpad ? 'Trackpad para mover el puntero' : 'Panel táctil para mover el puntero'}
      aria-disabled={disabled}
    >
      {isTrackpad ? (
        <>
          {/* Cuadrícula para reforzar la idea de "mapa de la pantalla". */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30">
            {Array.from({ length: 9 }).map((_, index) => (
              <div key={index} className="border border-white/10" />
            ))}
          </div>
          {trackpadState.active ? (
            <div
              className="pointer-events-none absolute h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300 shadow-[0_0_0_8px_rgba(56,189,248,0.15)]"
              style={{ left: `${trackpadState.x * 100}%`, top: `${trackpadState.y * 100}%` }}
            />
          ) : (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-zinc-400">
              {disabled ? 'Conecta una sala para controlar la tele.' : 'Toca el punto al que quieres que vaya.'}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-40 w-40 rounded-full border border-white/10" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-24 w-24 rounded-full border border-white/10" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-2 w-2 rounded-full bg-white/30" />
          </div>

          {padState.active ? (
            <>
              <div
                className="pointer-events-none absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-300/40 bg-emerald-300/5"
                style={{ left: padState.centerX, top: padState.centerY }}
              />
              <div
                className="pointer-events-none absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300 shadow-[0_0_0_8px_rgba(52,211,153,0.15)]"
                style={{
                  left: padState.centerX + padState.knobX,
                  top: padState.centerY + padState.knobY,
                }}
              />
            </>
          ) : (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-zinc-400">
              {disabled ? 'Conecta una sala para controlar la tele.' : 'Toca y arrastra para mover el puntero.'}
            </div>
          )}
        </>
      )}
    </div>
  );
}
