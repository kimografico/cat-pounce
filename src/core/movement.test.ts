import { describe, expect, it } from 'vitest';
import {
  createMovementState,
  DEFAULT_EDGE_PADDING,
  stepMovement,
  type MovementBounds,
  type MovementConfig,
} from './movement';

const bounds: MovementBounds = { width: 1000, height: 800 };

function config(overrides: Partial<MovementConfig> = {}): MovementConfig {
  return { acceleration: 100, maxSpeed: 1000, friction: 50, edgePadding: 0, ...overrides };
}

describe('createMovementState', () => {
  it('coloca el puntero en la posición inicial sin velocidad', () => {
    expect(createMovementState(120, 340)).toEqual({
      position: { x: 120, y: 340 },
      velocity: { x: 0, y: 0 },
    });
  });
});

describe('stepMovement', () => {
  it('no avanza la simulación con dt nulo o negativo', () => {
    const state = createMovementState(500, 400);

    expect(stepMovement(state, { x: 1, y: 0 }, 0, bounds)).toBe(state);
    expect(stepMovement(state, { x: 1, y: 0 }, -1, bounds)).toBe(state);
  });

  it('acelera con la entrada y se detiene por fricción al soltar', () => {
    let state = createMovementState(500, 400);

    state = stepMovement(state, { x: 1, y: 0 }, 0.1, bounds, config());
    expect(state.velocity.x).toBeCloseTo(5);
    expect(state.position.x).toBeCloseTo(500.25);

    state = stepMovement(state, { x: 0, y: 0 }, 0.1, bounds, config());
    expect(state.velocity.x).toBeCloseTo(2.5);
    expect(state.position.x).toBeCloseTo(500.375);

    state = stepMovement(state, { x: 0, y: 0 }, 0.1, bounds, config());
    expect(state.velocity).toEqual({ x: 0, y: 0 });
    expect(state.position.x).toBeCloseTo(500.375);
  });

  it('la fricción reduce también la velocidad negativa hasta detenerla', () => {
    let state = createMovementState(500, 400);

    state = stepMovement(state, { x: -1, y: 0 }, 0.1, bounds, config());
    expect(state.velocity.x).toBeCloseTo(-5);

    state = stepMovement(state, { x: 0, y: 0 }, 0.1, bounds, config());
    expect(state.velocity.x).toBeCloseTo(-2.5);

    state = stepMovement(state, { x: 0, y: 0 }, 0.1, bounds, config());
    expect(state.velocity.x).toBe(0);
  });

  it('un puntero en reposo sin entrada sigue en reposo', () => {
    const state = stepMovement(
      createMovementState(500, 400),
      { x: 0, y: 0 },
      0.1,
      bounds,
      config(),
    );

    expect(state.velocity).toEqual({ x: 0, y: 0 });
    expect(state.position).toEqual({ x: 500, y: 400 });
  });

  it('limita la entrada a ±1 y el paso de tiempo a 50 ms', () => {
    const state = stepMovement(
      createMovementState(500, 400),
      { x: 5, y: -5 },
      1,
      bounds,
      config({ maxSpeed: 10000 }),
    );

    expect(state.velocity.x).toBeCloseTo(5);
    expect(state.velocity.y).toBeCloseTo(-5);
    expect(state.position.x).toBeCloseTo(500.25);
    expect(state.position.y).toBeCloseTo(399.75);
  });

  it('limita la velocidad máxima también en diagonal', () => {
    const state = stepMovement(
      createMovementState(500, 400),
      { x: 1, y: 1 },
      0.1,
      bounds,
      config({ acceleration: 2000, maxSpeed: 100 }),
    );

    expect(Math.hypot(state.velocity.x, state.velocity.y)).toBeCloseTo(100);
    expect(state.velocity.x).toBeCloseTo(state.velocity.y);
  });

  it('mantiene el margen con el borde y anula la velocidad al chocar', () => {
    const smallBounds: MovementBounds = { width: 400, height: 300 };
    const noFriction = config({ friction: 0, edgePadding: DEFAULT_EDGE_PADDING });

    const bottomRight = stepMovement(
      { position: { x: 349, y: 249 }, velocity: { x: 100, y: 100 } },
      { x: 0, y: 0 },
      0.1,
      smallBounds,
      noFriction,
    );
    expect(bottomRight.position).toEqual({ x: 350, y: 250 });
    expect(bottomRight.velocity).toEqual({ x: 0, y: 0 });

    const topLeft = stepMovement(
      { position: { x: 51, y: 51 }, velocity: { x: -100, y: -100 } },
      { x: 0, y: 0 },
      0.1,
      smallBounds,
      noFriction,
    );
    expect(topLeft.position).toEqual({ x: 50, y: 50 });
    expect(topLeft.velocity).toEqual({ x: 0, y: 0 });
  });

  it('reduce el margen en pantallas pequeñas y no admite márgenes negativos', () => {
    const tiny: MovementBounds = { width: 100, height: 60 };
    const state = stepMovement(
      createMovementState(50, 30),
      { x: 1, y: 1 },
      0.1,
      tiny,
      config({ edgePadding: 1000 }),
    );

    expect(state.position.x).toBeCloseTo(50.25);
    expect(state.position.y).toBe(30);
    expect(state.velocity.y).toBe(0);

    const withoutPadding = stepMovement(
      createMovementState(0, 0),
      { x: -1, y: -1 },
      0.1,
      bounds,
      config({ edgePadding: -20 }),
    );
    expect(withoutPadding.position).toEqual({ x: 0, y: 0 });
  });

  it('no mueve el puntero si la pantalla no tiene tamaño', () => {
    const state = stepMovement(
      createMovementState(0, 0),
      { x: 1, y: 1 },
      0.1,
      { width: 0, height: 0 },
      config(),
    );

    expect(state.position).toEqual({ x: 0, y: 0 });
  });

  it('devuelve un estado nuevo sin mutar el anterior', () => {
    const state = createMovementState(500, 400);
    const next = stepMovement(state, { x: 1, y: 0 }, 0.1, bounds, config());

    expect(next).not.toBe(state);
    expect(state).toEqual({
      position: { x: 500, y: 400 },
      velocity: { x: 0, y: 0 },
    });
  });
});
