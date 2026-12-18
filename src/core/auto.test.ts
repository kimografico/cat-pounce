import { describe, expect, it } from 'vitest';
import {
  autoMinY,
  clampToBottomThird,
  createAutoState,
  stepAuto,
  type AutoState,
} from './auto';

const bounds = { width: 1200, height: 900 };

function randomSequence(...values: number[]): () => number {
  const queue = [...values];
  return () => queue.shift() ?? 0;
}

describe('autoMinY', () => {
  it('limita el modo automático al tercio inferior de la pantalla', () => {
    expect(autoMinY(bounds)).toBe(600);
  });
});

describe('clampToBottomThird', () => {
  it('sitúa el puntero en el tercio inferior respetando los márgenes', () => {
    expect(clampToBottomThird({ x: 10, y: 100 }, bounds)).toEqual({ x: 50, y: 600 });
    expect(clampToBottomThird({ x: 1190, y: 880 }, bounds)).toEqual({ x: 1150, y: 850 });
    expect(clampToBottomThird({ x: 150, y: 700 }, bounds)).toEqual({ x: 150, y: 700 });
  });

  it('admite pantallas más pequeñas que el margen por defecto', () => {
    expect(clampToBottomThird({ x: 0, y: 0 }, { width: 60, height: 30 })).toEqual({
      x: 15,
      y: 20,
    });
  });
});

describe('createAutoState', () => {
  it('arranca en fase de movimiento con un objetivo en el tercio inferior', () => {
    // El estado inicial consume dos aleatorios para el punto y uno para la duración.
    const state = createAutoState(bounds, randomSequence(0.5, 0.5, 0.5));

    expect(state.phase).toBe('move');
    expect(state.target).toEqual({ x: 600, y: 750 });
    expect(state.timer).toBeCloseTo(1.6);
  });
});

describe('stepAuto', () => {
  it('no avanza con dt nulo o negativo', () => {
    const state = createAutoState(bounds, randomSequence(0.5, 0.5, 0.5));

    expect(stepAuto(state, { x: 100, y: 700 }, 0, bounds).state).toBe(state);
    expect(stepAuto(state, { x: 100, y: 700 }, -1, bounds).input).toEqual({ x: 0, y: 0 });
  });

  it('devuelve una dirección normalizada hacia el objetivo y consume el temporizador', () => {
    const state: AutoState = { phase: 'move', timer: 2, target: { x: 600, y: 700 } };

    const result = stepAuto(state, { x: 400, y: 700 }, 0.1, bounds);

    expect(result.input).toEqual({ x: 1, y: 0 });
    expect(result.state.timer).toBeCloseTo(1.95);
    expect(state.timer).toBe(2);
  });

  it('reajusta el objetivo al cambiar el tamaño de la pantalla', () => {
    const state: AutoState = { phase: 'move', timer: 2, target: { x: 1500, y: 100 } };
    const smaller = { width: 800, height: 600 };

    const result = stepAuto(state, { x: 100, y: 500 }, 0.1, smaller);

    expect(result.state.target).toEqual({ x: 800, y: 400 });
  });

  it('no envía entrada durante la fase de pausa', () => {
    const state: AutoState = { phase: 'pause', timer: 1, target: { x: 600, y: 700 } };

    const result = stepAuto(state, { x: 500, y: 700 }, 0.1, bounds);

    expect(result.state.phase).toBe('pause');
    expect(result.state.timer).toBeCloseTo(0.95);
    expect(result.input).toEqual({ x: 0, y: 0 });
  });

  it('elige una pausa o un nuevo movimiento al llegar al objetivo', () => {
    const state: AutoState = { phase: 'move', timer: 2, target: { x: 604, y: 700 } };
    const position = { x: 600, y: 700 };

    const paused = stepAuto(state, position, 0.1, bounds, randomSequence(0.2, 0.5, 0.5, 0.5));
    expect(paused.state.phase).toBe('pause');
    expect(paused.input).toEqual({ x: 0, y: 0 });

    const moved = stepAuto(state, position, 0.1, bounds, randomSequence(0.8, 0.5, 0.5, 0.5));
    expect(moved.state.phase).toBe('move');
    expect(moved.state.target).toEqual({ x: 600, y: 750 });
    expect(moved.input).toEqual({ x: 0, y: 1 });
  });

  it('no empuja cuando el objetivo está casi alcanzado al final de la fase', () => {
    const state: AutoState = { phase: 'dart', timer: 0.2, target: { x: 602, y: 700 } };

    const result = stepAuto(state, { x: 600, y: 700 }, 0.1, bounds);

    expect(result.state.phase).toBe('dart');
    expect(result.input).toEqual({ x: 0, y: 0 });
  });

  it('elige la siguiente fase al agotarse el temporizador', () => {
    const expired: AutoState = { phase: 'move', timer: 0.05, target: { x: 1000, y: 700 } };
    const cases = [
      { roll: 0.1, phase: 'pause' },
      { roll: 0.3, phase: 'move' },
      { roll: 0.7, phase: 'dart' },
      { roll: 0.9, phase: 'hide' },
    ] as const;

    for (const { roll, phase } of cases) {
      const result = stepAuto(expired, { x: 100, y: 700 }, 0.1, bounds, randomSequence(roll, 0.5, 0.5, 0.5));
      expect(result.state.phase).toBe(phase);
    }
  });

  it('esconde el puntero junto a uno de los bordes del tercio inferior', () => {
    const expired: AutoState = { phase: 'move', timer: 0.05, target: { x: 1000, y: 700 } };
    const position = { x: 100, y: 700 };

    const left = stepAuto(expired, position, 0.1, bounds, randomSequence(0.9, 0.1, 0.5, 0.5));
    expect(left.state.target.x).toBeCloseTo(36);

    const right = stepAuto(expired, position, 0.1, bounds, randomSequence(0.9, 0.5, 0.5, 0.5));
    expect(right.state.target.x).toBeCloseTo(1164);

    const bottom = stepAuto(expired, position, 0.1, bounds, randomSequence(0.9, 0.9, 0.5, 0.5));
    expect(bottom.state.target.y).toBeCloseTo(864);
  });

  it('limita el paso de tiempo para evitar saltos largos', () => {
    const state: AutoState = { phase: 'move', timer: 2, target: { x: 600, y: 700 } };

    const result = stepAuto(state, { x: 100, y: 700 }, 1, bounds);

    expect(result.state.timer).toBeCloseTo(1.95);
  });
});
