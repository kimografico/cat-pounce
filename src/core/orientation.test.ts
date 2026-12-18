import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ORIENTATION_CONFIG,
  angleFromVelocity,
  normalizeAngle,
  shortestAngleDelta,
  stepOrientation,
  type OrientationConfig,
} from './orientation';

const slowTurn: OrientationConfig = { minSpeed: 1, turnSpeed: Math.PI };

describe('normalizeAngle', () => {
  it('normaliza cualquier ángulo al rango (-PI, PI]', () => {
    expect(normalizeAngle(0)).toBe(0);
    expect(normalizeAngle(Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(normalizeAngle(Math.PI * 3)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(-Math.PI)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2);
    expect(normalizeAngle(-Math.PI * 2)).toBeCloseTo(0);
  });
});

describe('shortestAngleDelta', () => {
  it('elige el camino corto al cruzar ±180°', () => {
    expect(shortestAngleDelta(Math.PI * 0.9, -Math.PI * 0.9)).toBeCloseTo(Math.PI * 0.2);
    expect(shortestAngleDelta(-Math.PI * 0.9, Math.PI * 0.9)).toBeCloseTo(-Math.PI * 0.2);
    expect(shortestAngleDelta(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
  });
});

describe('angleFromVelocity', () => {
  it('usa atan2 de la velocidad salvo por debajo del umbral', () => {
    expect(angleFromVelocity({ x: 0, y: 0 }, 1.2, 1)).toBe(1.2);
    expect(angleFromVelocity({ x: 0.5, y: 0.5 }, 1.2, 1)).toBe(1.2);
    expect(angleFromVelocity({ x: 1, y: 0 }, 1.2, 1)).toBe(0);
    expect(angleFromVelocity({ x: 0, y: -2 }, 1.2, 1)).toBeCloseTo(-Math.PI / 2);
  });
});

describe('stepOrientation', () => {
  it('no gira con dt nulo o negativo', () => {
    const velocity = { x: 0, y: 1 };

    expect(stepOrientation(0.5, velocity, 0)).toBe(0.5);
    expect(stepOrientation(0.5, velocity, -1)).toBe(0.5);
  });

  it('conserva el ángulo si la velocidad está por debajo del umbral', () => {
    const config: OrientationConfig = { ...DEFAULT_ORIENTATION_CONFIG, minSpeed: 10 };

    expect(stepOrientation(1, { x: 1, y: 0 }, 0.1, config)).toBe(1);
  });

  it('gira por el camino corto, con el signo y el límite correctos', () => {
    const target = -Math.PI * 0.9;
    // ×2 para que la velocidad supere el umbral aunque cos/sin redondeen por debajo.
    const velocity = { x: Math.cos(target) * 2, y: Math.sin(target) * 2 };
    const from = Math.PI * 0.9;
    const maxStep = slowTurn.turnSpeed * 0.05;

    const clockwise = stepOrientation(from, velocity, 0.1, slowTurn);
    expect(clockwise).toBeCloseTo(from + maxStep);

    const opposite = { x: Math.cos(from) * 2, y: Math.sin(from) * 2 };
    const counterClockwise = stepOrientation(-from, opposite, 0.1, slowTurn);
    expect(counterClockwise).toBeCloseTo(-from - maxStep);

    // Un dt grande no debe producir un giro brusco tras una pausa.
    const afterPause = stepOrientation(from, velocity, 1, slowTurn);
    expect(afterPause).toBeCloseTo(from + maxStep);
  });

  it('llega al ángulo objetivo cuando el giro permitido alcanza la diferencia', () => {
    const target = -Math.PI * 0.9;
    const velocity = { x: Math.cos(target) * 2, y: Math.sin(target) * 2 };
    const fastTurn: OrientationConfig = { minSpeed: 1, turnSpeed: Math.PI * 10 };

    const result = stepOrientation(Math.PI * 0.9, velocity, 0.1, fastTurn);
    expect(result).toBeCloseTo(normalizeAngle(target));
  });
});
