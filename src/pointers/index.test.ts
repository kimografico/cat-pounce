import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Pointer } from './types';

let pointers: readonly Pointer[];

beforeAll(async () => {
  vi.stubGlobal('Path2D', class Path2D {});
  ({ pointers } = await import('./index'));
});

describe('registro de punteros', () => {
  it('tiene ids únicos y no vacíos', () => {
    const ids = pointers.map((pointer) => pointer.id);
    expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('tiene nombres no vacíos y draw definido', () => {
    for (const pointer of pointers) {
      expect(pointer.name.trim().length).toBeGreaterThan(0);
      expect(typeof pointer.draw).toBe('function');
      expect(typeof pointer.rotates).toBe('boolean');
    }
  });

  it('incluye los punteros esperados de la v1/actuales', () => {
    expect(pointers.map((pointer) => pointer.id)).toEqual([
      'laser',
      'fish',
      'fish2',
      'mouse',
      'fly',
      'lizard',
      'snake',
      'spider',
      'manta-ray',
    ]);
  });
});
