import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildWebSocketUrl, createRelayConnection } from './connection';

class MockWebSocket {
  static OPEN = 1;
  static CONNECTING = 0;
  static CLOSED = 3;
  static instances: MockWebSocket[] = [];

  readyState = MockWebSocket.CONNECTING;
  url: string;
  sent: string[] = [];
  private listeners = new Map<string, Array<(event?: unknown) => void>>();

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  addEventListener(type: string, listener: (event?: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    this.emit('close');
  }

  emit(type: string, event?: unknown) {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  open() {
    this.readyState = MockWebSocket.OPEN;
    this.emit('open');
  }
}

const originalWindow = globalThis.window;

beforeEach(() => {
  MockWebSocket.instances = [];
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', MockWebSocket as unknown as typeof WebSocket);
  vi.stubGlobal('window', {
    location: { href: 'http://localhost:5173/remote.html?room=ABC123' },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  if (originalWindow === undefined) {
    // @ts-expect-error cleanup in node test env
    delete globalThis.window;
  } else {
    vi.stubGlobal('window', originalWindow);
  }
});

describe('buildWebSocketUrl (remote)', () => {
  it('usa localhost:8787 en desarrollo local por defecto', () => {
    vi.stubEnv('VITE_RELAY_URL', '');
    const url = new URL(buildWebSocketUrl('ABC123'));
    expect(url.origin).toBe('ws://localhost:8787');
    expect(url.pathname).toBe('/ws');
    expect(url.searchParams.get('room')).toBe('ABC123');
    expect(url.searchParams.get('role')).toBe('remote');
  });

  it('usa VITE_RELAY_URL pública cuando procede', () => {
    vi.stubEnv('VITE_RELAY_URL', 'wss://relay.example.com/ws');
    (globalThis.window as Window).location.href = 'https://game.example.com/remote.html';
    expect(buildWebSocketUrl('ABC123')).toBe('wss://relay.example.com/ws?room=ABC123&role=remote');
  });
});

describe('createRelayConnection', () => {
  it('rechaza sala inválida', () => {
    const statuses: string[] = [];
    const conn = createRelayConnection({
      room: 'bad',
      onStatusChange: (status) => statuses.push(status),
    });

    conn.connect();
    expect(statuses).toEqual(['error']);
    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it('conecta, envía solo cuando está abierto y recibe errores', () => {
    const statuses: Array<{ status: string; detail?: string }> = [];
    const conn = createRelayConnection({
      room: 'abc123',
      onStatusChange: (status, detail) => statuses.push({ status, detail }),
    });

    expect(conn.send({ type: 'auto', enabled: true })).toBe(false);

    conn.connect();
    const socket = MockWebSocket.instances[0]!;
    expect(statuses[0]).toEqual({ status: 'connecting', detail: undefined });
    expect(conn.send({ type: 'auto', enabled: true })).toBe(false);

    socket.open();
    expect(statuses.at(-1)).toEqual({ status: 'connected', detail: undefined });
    expect(conn.send({ type: 'move', dx: 0.5, dy: -0.25 })).toBe(true);
    expect(socket.sent).toEqual([JSON.stringify({ type: 'move', dx: 0.5, dy: -0.25 })]);

    socket.emit('message', { data: JSON.stringify({ type: 'error', message: 'Sala llena' }) });
    expect(statuses.at(-1)).toEqual({ status: 'error', detail: 'Sala llena' });
  });

  it('reconecta tras cierre inesperado y no reconecta tras cierre manual', () => {
    const statuses: string[] = [];
    const conn = createRelayConnection({
      room: 'ABC123',
      onStatusChange: (status) => statuses.push(status),
    });

    conn.connect();
    const first = MockWebSocket.instances[0]!;
    first.open();
    first.emit('close');

    expect(statuses).toContain('reconnecting');
    vi.advanceTimersByTime(1500);
    expect(MockWebSocket.instances).toHaveLength(2);

    conn.close();
    const second = MockWebSocket.instances[1]!;
    second.emit('close');
    vi.advanceTimersByTime(2000);
    expect(MockWebSocket.instances).toHaveLength(2);
  });
});
