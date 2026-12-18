import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ROOM_CODE_LENGTH,
  createRoomCode,
  isRemoteMessage,
  isValidRoomCode,
  normalizeRoomCode,
  parseRemoteMessage,
} from './protocol';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('códigos de sala', () => {
  it('normaliza el código introducido en el móvil', () => {
    expect(normalizeRoomCode('  ab3d7z ')).toBe('AB3D7Z');
    expect(normalizeRoomCode('')).toBe('');
  });

  it('valida el formato de 6 caracteres alfanuméricos en mayúsculas', () => {
    expect(isValidRoomCode('AB3D7Z')).toBe(true);
    expect(isValidRoomCode('ab3d7z')).toBe(false);
    expect(isValidRoomCode('AB3D7')).toBe(false);
    expect(isValidRoomCode('AB3D7Z9')).toBe(false);
    expect(isValidRoomCode('AB-D7Z')).toBe(false);
  });

  it('genera códigos aleatorios sin caracteres ambiguos', () => {
    const random = vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation((array) => {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = (i * 37) % 256;
      }
      return array;
    });

    const code = createRoomCode();

    expect(code).toHaveLength(ROOM_CODE_LENGTH);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(random).toHaveBeenCalledOnce();
  });
});

describe('isRemoteMessage', () => {
  it('acepta los cinco tipos de mensaje del protocolo', () => {
    expect(isRemoteMessage({ type: 'move', dx: 0.5, dy: -1 })).toBe(true);
    expect(isRemoteMessage({ type: 'pointer', id: 'laser' })).toBe(true);
    expect(isRemoteMessage({ type: 'auto', enabled: true })).toBe(true);
    expect(isRemoteMessage({ type: 'target', x: 0, y: 1 })).toBe(true);
    expect(isRemoteMessage({ type: 'targetRelease' })).toBe(true);
  });

  it('rechaza mensajes desconocidos, incompletos o con valores inválidos', () => {
    const invalid: unknown[] = [
      null,
      42,
      'move',
      [],
      {},
      { type: 123 },
      { type: 'unknown' },
      { type: 'move', dx: 1 },
      { type: 'move', dx: 1, dy: Infinity },
      { type: 'move', dx: NaN, dy: 0 },
      { type: 'move', dx: '1', dy: 0 },
      { type: 'move', dx: 0, dy: 0, extra: true },
      { type: 'pointer', id: '' },
      { type: 'pointer', id: 5 },
      { type: 'pointer', id: 'laser', extra: 1 },
      { type: 'auto', enabled: 'true' },
      { type: 'auto', enabled: true, extra: 1 },
      { type: 'target', x: -0.1, y: 0.5 },
      { type: 'target', x: 0.5, y: 1.1 },
      { type: 'target', x: NaN, y: 0.5 },
      { type: 'target', x: 0.5 },
      { type: 'targetRelease', extra: 1 },
    ];

    for (const value of invalid) {
      expect(isRemoteMessage(value)).toBe(false);
    }
  });
});

describe('parseRemoteMessage', () => {
  it('devuelve el mensaje solo si el JSON es válido y cumple el protocolo', () => {
    expect(parseRemoteMessage('{"type":"auto","enabled":false}')).toEqual({
      type: 'auto',
      enabled: false,
    });
    expect(parseRemoteMessage('no es json')).toBeNull();
    expect(parseRemoteMessage('{"type":"move","dx":1}')).toBeNull();
    expect(parseRemoteMessage('null')).toBeNull();
  });
});
