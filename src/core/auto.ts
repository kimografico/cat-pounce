import { DEFAULT_EDGE_PADDING, type Vector } from './movement';

export interface AutoBounds {
  width: number;
  height: number;
}

type AutoPhase = 'pause' | 'move' | 'dart' | 'hide';

export interface AutoState {
  phase: AutoPhase;
  /** Tiempo restante en la fase actual, en segundos. */
  timer: number;
  /** Punto objetivo dentro del tercio inferior. */
  target: Vector;
}

export interface AutoStepResult {
  state: AutoState;
  /** Dirección deseada, compatible con stepMovement. */
  input: Vector;
}

/** Límite superior del área permitida: solo el tercio inferior de la pantalla. */
export function autoMinY(bounds: AutoBounds): number {
  return bounds.height * (2 / 3);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function randomBetween(random: () => number, min: number, max: number): number {
  return min + random() * (max - min);
}

function pickPointInBottomThird(bounds: AutoBounds, random: () => number): Vector {
  const minY = autoMinY(bounds);
  const padding = Math.min(bounds.width, bounds.height) * 0.06;
  return {
    x: clamp(randomBetween(random, padding, bounds.width - padding), 0, bounds.width),
    y: clamp(randomBetween(random, minY + padding, bounds.height - padding), minY, bounds.height),
  };
}

function pickHidePoint(bounds: AutoBounds, random: () => number): Vector {
  const minY = autoMinY(bounds);
  const padding = Math.min(bounds.width, bounds.height) * 0.04;
  const edge = Math.floor(random() * 3);

  if (edge === 0) {
    // Borde izquierdo, dentro del tercio inferior.
    return { x: padding, y: clamp(randomBetween(random, minY + padding, bounds.height - padding), minY, bounds.height) };
  }
  if (edge === 1) {
    // Borde derecho, dentro del tercio inferior.
    return {
      x: Math.max(padding, bounds.width - padding),
      y: clamp(randomBetween(random, minY + padding, bounds.height - padding), minY, bounds.height),
    };
  }
  // Borde inferior.
  return {
    x: clamp(randomBetween(random, padding, bounds.width - padding), 0, bounds.width),
    y: Math.max(minY, bounds.height - padding),
  };
}

function chooseNextPhase(random: () => number): AutoPhase {
  const roll = random();
  if (roll < 0.18) return 'pause';
  if (roll < 0.58) return 'move';
  if (roll < 0.82) return 'dart';
  return 'hide';
}

function phaseDuration(phase: AutoPhase, random: () => number): number {
  switch (phase) {
    case 'pause':
      // Siempre por debajo de 3 s para cumplir el criterio de aceptación.
      return randomBetween(random, 0.35, 1.6);
    case 'move':
      return randomBetween(random, 0.8, 2.4);
    case 'dart':
      return randomBetween(random, 0.25, 0.8);
    case 'hide':
      return randomBetween(random, 0.8, 2.2);
  }
}

function enterPhase(phase: AutoPhase, bounds: AutoBounds, random: () => number): AutoState {
  const target = phase === 'hide' ? pickHidePoint(bounds, random) : pickPointInBottomThird(bounds, random);
  return {
    phase,
    timer: phaseDuration(phase, random),
    target,
  };
}

/** Crea el estado inicial del modo automático. */
export function createAutoState(bounds: AutoBounds, random: () => number = Math.random): AutoState {
  return enterPhase('move', bounds, random);
}

/**
 * Mantiene un punto dentro del tercio inferior.
 * Útil al activar el modo automático si el puntero estaba más arriba.
 */
export function clampToBottomThird(position: Vector, bounds: AutoBounds): Vector {
  const padding = Math.min(DEFAULT_EDGE_PADDING, Math.min(bounds.width, bounds.height) / 2);
  const minX = padding;
  const maxX = Math.max(minX, bounds.width - padding);
  const minY = Math.max(autoMinY(bounds), padding);
  const maxY = Math.max(minY, bounds.height - padding);

  return {
    x: clamp(position.x, minX, maxX),
    y: clamp(position.y, minY, maxY),
  };
}

function directionToTarget(position: Vector, target: Vector): Vector {
  const dx = target.x - position.x;
  const dy = target.y - position.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 6) {
    return { x: 0, y: 0 };
  }
  return { x: dx / distance, y: dy / distance };
}

/**
 * Avanza el modo automático un paso y devuelve la entrada de movimiento.
 *
 * Alterna paradas, movimientos, acelerones y escondites breves por un borde.
 * Los objetivos se mantienen dentro del tercio inferior de la pantalla.
 */
export function stepAuto(
  state: AutoState,
  position: Vector,
  dt: number,
  bounds: AutoBounds,
  random: () => number = Math.random,
): AutoStepResult {
  if (dt <= 0) {
    return { state, input: { x: 0, y: 0 } };
  }

  const stepDt = Math.min(dt, 0.05);
  let next: AutoState = {
    ...state,
    // Reajusta el objetivo si la pantalla cambia de tamaño.
    target: {
      x: clamp(state.target.x, 0, Math.max(0, bounds.width)),
      y: clamp(state.target.y, autoMinY(bounds), Math.max(0, bounds.height)),
    },
  };

  next.timer -= stepDt;

  const distanceToTarget = Math.hypot(next.target.x - position.x, next.target.y - position.y);
  const arrived = distanceToTarget < 10;

  // Si llegó al objetivo durante un movimiento/acelerón/escondite, pasa a una pausa breve o a otro movimiento.
  if (arrived && next.phase !== 'pause' && next.timer > 0.3) {
    next = enterPhase(random() < 0.45 ? 'pause' : 'move', bounds, random);
  } else if (next.timer <= 0) {
    next = enterPhase(chooseNextPhase(random), bounds, random);
  }

  if (next.phase === 'pause') {
    return { state: next, input: { x: 0, y: 0 } };
  }

  const direction = directionToTarget(position, next.target);
  // El acelerón usa la misma dirección pero a máxima intensidad; la aceleración la gestiona movement.
  return { state: next, input: direction };
}
