import { useEffect, useRef, useState } from 'react';

interface TouchPadProps {
  onMove: (dx: number, dy: number) => void;
  disabled?: boolean;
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

const IDLE_STATE: PadState = {
  active: false,
  centerX: 0,
  centerY: 0,
  knobX: 0,
  knobY: 0,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function TouchPad({ onMove, disabled = false }: TouchPadProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);
  const moveRef = useRef({ dx: 0, dy: 0 });
  const [state, setState] = useState<PadState>(IDLE_STATE);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  const onMoveRef = useRef(onMove);

  useEffect(() => {
    if (disabled) return;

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
  }, [disabled]);

  const stop = () => {
    pointerIdRef.current = null;
    moveRef.current = { dx: 0, dy: 0 };
    setState(IDLE_STATE);
    onMoveRef.current(0, 0);
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;

    const rect = pad.getBoundingClientRect();
    const centerX = state.active ? state.centerX : clientX - rect.left;
    const centerY = state.active ? state.centerY : clientY - rect.top;

    const rawDx = clientX - rect.left - centerX;
    const rawDy = clientY - rect.top - centerY;
    const distance = Math.hypot(rawDx, rawDy);

    if (distance < DEAD_ZONE) {
      moveRef.current = { dx: 0, dy: 0 };
      setState({ active: true, centerX, centerY, knobX: 0, knobY: 0 });
      return;
    }

    const limitedDistance = Math.min(distance, MAX_DISTANCE);
    const nx = rawDx / distance;
    const ny = rawDy / distance;
    const magnitude = limitedDistance / MAX_DISTANCE;

    moveRef.current = { dx: nx * magnitude, dy: ny * magnitude };
    setState({
      active: true,
      centerX,
      centerY,
      knobX: nx * limitedDistance,
      knobY: ny * limitedDistance,
    });
  };

  return (
    <div
      ref={padRef}
      className={`relative h-64 touch-none select-none rounded-2xl border ${
        disabled
          ? 'border-white/5 bg-zinc-950/60 text-zinc-600'
          : 'border-emerald-400/20 bg-[radial-gradient(circle_at_center,_rgba(52,211,153,0.18),_rgba(24,24,27,0.2)_55%,_rgba(9,9,11,1)_100%)]'
      }`}
      onPointerDown={(event) => {
        if (disabled) return;
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);

        const pad = padRef.current;
        if (!pad) return;
        const rect = pad.getBoundingClientRect();
        const centerX = clamp(event.clientX - rect.left, 56, rect.width - 56);
        const centerY = clamp(event.clientY - rect.top, 56, rect.height - 56);
        moveRef.current = { dx: 0, dy: 0 };
        setState({ active: true, centerX, centerY, knobX: 0, knobY: 0 });
      }}
      onPointerMove={(event) => {
        if (disabled) return;
        if (pointerIdRef.current !== event.pointerId) return;
        updateFromPointer(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        if (pointerIdRef.current !== event.pointerId) return;
        stop();
      }}
      onPointerCancel={(event) => {
        if (pointerIdRef.current !== event.pointerId) return;
        stop();
      }}
      onLostPointerCapture={() => {
        if (pointerIdRef.current !== null) {
          stop();
        }
      }}
      role="application"
      aria-label="Panel táctil para mover el puntero"
      aria-disabled={disabled}
    >
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-40 w-40 rounded-full border border-white/10" />
      </div>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-24 w-24 rounded-full border border-white/10" />
      </div>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-2 w-2 rounded-full bg-white/30" />
      </div>

      {state.active ? (
        <>
          <div
            className="pointer-events-none absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-300/40 bg-emerald-300/5"
            style={{ left: state.centerX, top: state.centerY }}
          />
          <div
            className="pointer-events-none absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300 shadow-[0_0_0_8px_rgba(52,211,153,0.15)]"
            style={{ left: state.centerX + state.knobX, top: state.centerY + state.knobY }}
          />
        </>
      ) : (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-zinc-400">
          {disabled ? 'Conecta una sala para controlar la tele.' : 'Toca y arrastra para mover el puntero.'}
        </div>
      )}
    </div>
  );
}
