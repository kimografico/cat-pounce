export interface Vector {
  x: number;
  y: number;
}

export interface MovementState {
  /** Posición en píxeles. */
  position: Vector;
  /** Velocidad en píxeles por segundo. */
  velocity: Vector;
}

export interface MovementBounds {
  width: number;
  height: number;
}

export interface MovementConfig {
  /** Aceleración en píxeles por segundo al cuadrado. */
  acceleration: number;
  /** Velocidad máxima en píxeles por segundo. */
  maxSpeed: number;
  /**
   * Fricción aplicada cuando no hay entrada, en píxeles por segundo al cuadrado.
   * Modela la inercia: a mayor valor, antes se detiene.
   */
  friction: number;
  /** Margen mínimo (px) que el puntero mantiene con los bordes de la pantalla. */
  edgePadding: number;
}

/** Margen por defecto para que el puntero no se corte en los bordes. */
export const DEFAULT_EDGE_PADDING = 50;

/** Configuración por defecto pensada para una tele a 1080p. */
export const DEFAULT_MOVEMENT_CONFIG: MovementConfig = {
  acceleration: 2400,
  maxSpeed: 1400,
  friction: 1800,
  edgePadding: DEFAULT_EDGE_PADDING,
};

export function createMovementState(x: number, y: number): MovementState {
  return {
    position: { x, y },
    velocity: { x: 0, y: 0 },
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function resolveEdgePadding(bounds: MovementBounds, edgePadding: number): number {
  const maxPadding = Math.min(bounds.width, bounds.height) / 2;
  return clamp(edgePadding, 0, Math.max(0, maxPadding));
}

function clampMagnitude(vector: Vector, max: number): Vector {
  const magnitude = Math.hypot(vector.x, vector.y);
  if (magnitude <= max || magnitude === 0) {
    return vector;
  }
  const scale = max / magnitude;
  return { x: vector.x * scale, y: vector.y * scale };
}

function applyFriction(velocity: number, friction: number, dt: number): number {
  if (velocity === 0) {
    return 0;
  }

  const delta = friction * dt;
  if (Math.abs(velocity) <= delta) {
    return 0;
  }

  return velocity > 0 ? velocity - delta : velocity + delta;
}

/**
 * Avanza la simulación de movimiento un paso.
 *
 * - `input` es la dirección deseada (-1, 0 o 1 en cada eje). No necesita estar normalizada.
 * - `dt` es el tiempo transcurrido en segundos.
 * - La posición resultante queda siempre dentro de `bounds`, respetando un margen con el borde.
 */
export function stepMovement(
  state: MovementState,
  input: Vector,
  dt: number,
  bounds: MovementBounds,
  config: MovementConfig = DEFAULT_MOVEMENT_CONFIG,
): MovementState {
  if (dt <= 0) {
    return state;
  }

  // Evita saltos grandes tras pausas o cambios de pestaña.
  const stepDt = Math.min(dt, 0.05);
  const edgePadding = resolveEdgePadding(bounds, config.edgePadding);
  const minX = edgePadding;
  const maxX = Math.max(edgePadding, bounds.width - edgePadding);
  const minY = edgePadding;
  const maxY = Math.max(edgePadding, bounds.height - edgePadding);

  let velocityX = state.velocity.x;
  let velocityY = state.velocity.y;

  const hasInputX = input.x !== 0;
  const hasInputY = input.y !== 0;

  if (hasInputX) {
    velocityX += clamp(input.x, -1, 1) * config.acceleration * stepDt;
  } else {
    velocityX = applyFriction(velocityX, config.friction, stepDt);
  }

  if (hasInputY) {
    velocityY += clamp(input.y, -1, 1) * config.acceleration * stepDt;
  } else {
    velocityY = applyFriction(velocityY, config.friction, stepDt);
  }

  const limited = clampMagnitude({ x: velocityX, y: velocityY }, config.maxSpeed);
  velocityX = limited.x;
  velocityY = limited.y;

  let x = state.position.x + velocityX * stepDt;
  let y = state.position.y + velocityY * stepDt;

  // Limita a la pantalla (con margen); al chocar, se anula la velocidad en ese eje.
  if (x < minX) {
    x = minX;
    velocityX = 0;
  } else if (x > maxX) {
    x = maxX;
    velocityX = 0;
  }

  if (y < minY) {
    y = minY;
    velocityY = 0;
  } else if (y > maxY) {
    y = maxY;
    velocityY = 0;
  }

  // Con pantalla de tamaño 0 no hay recorrido posible.
  const clampedX = clamp(x, minX, maxX);
  const clampedY = clamp(y, minY, maxY);

  return {
    position: { x: clampedX, y: clampedY },
    velocity: { x: velocityX, y: velocityY },
  };
}
