import type { Vector } from './movement';

export interface OrientationConfig {
  /** Velocidad mínima (px/s) para actualizar la dirección. */
  minSpeed: number;
  /** Velocidad máxima de giro en radianes por segundo. */
  turnSpeed: number;
}

/** Configuración por defecto: gira rápido pero con suavizado visible. */
export const DEFAULT_ORIENTATION_CONFIG: OrientationConfig = {
  // Umbral bajo: evita jitter en reposo (velocidad queda en 0 exacto por fricción),
  // pero permite actualizar la dirección en giros cerrados y cambios bruscos.
  minSpeed: 1,
  turnSpeed: Math.PI * 4,
};

/** Normaliza un ángulo al rango (-PI, PI]. */
export function normalizeAngle(angle: number): number {
  const fullTurn = Math.PI * 2;
  let normalized = angle % fullTurn;

  if (normalized > Math.PI) {
    normalized -= fullTurn;
  } else if (normalized <= -Math.PI) {
    normalized += fullTurn;
  }

  return normalized;
}

/** Devuelve la diferencia más corta de `from` a `to`, en el rango (-PI, PI]. */
export function shortestAngleDelta(from: number, to: number): number {
  return normalizeAngle(to - from);
}

/**
 * Calcula el ángulo objetivo según la velocidad.
 * Si la velocidad está por debajo del umbral, conserva `fallbackAngle`.
 */
export function angleFromVelocity(velocity: Vector, fallbackAngle: number, minSpeed: number): number {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed < minSpeed) {
    return fallbackAngle;
  }

  return Math.atan2(velocity.y, velocity.x);
}

/**
 * Avanza la orientación un paso.
 *
 * - Usa `atan2` de la velocidad como dirección objetivo.
 * - Si la velocidad está por debajo del umbral, conserva el ángulo actual.
 * - Gira por el camino corto, limitado por `turnSpeed`.
 */
export function stepOrientation(
  currentAngle: number,
  velocity: Vector,
  dt: number,
  config: OrientationConfig = DEFAULT_ORIENTATION_CONFIG,
): number {
  if (dt <= 0) {
    return currentAngle;
  }

  // Evita giros bruscos tras pausas o cambios de pestaña.
  const stepDt = Math.min(dt, 0.05);
  const targetAngle = angleFromVelocity(velocity, currentAngle, config.minSpeed);

  if (targetAngle === currentAngle) {
    return currentAngle;
  }

  const delta = shortestAngleDelta(currentAngle, targetAngle);
  const maxStep = config.turnSpeed * stepDt;

  if (Math.abs(delta) <= maxStep) {
    return normalizeAngle(targetAngle);
  }

  return normalizeAngle(currentAngle + Math.sign(delta) * maxStep);
}
