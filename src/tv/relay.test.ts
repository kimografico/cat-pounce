import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildWebSocketUrl, createTvRelayConnection } from './relay';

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
    location: { href: 'http://localhost:5173/index.html?room=ABC123' },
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

describe('buildWebSocketUrl (tv)', () => {
  it('usa localhost:8787 en desarrollo local por defecto', () => {
    vi.stubEnv('VITE_RELAY_URL', '');
    const url = new URL(buildWebSocketUrl('ABC123'));
    expect(url.origin).toBe('ws://localhost:8787');
    expect(url.pathname).toBe('/ws');
    expect(url.searchParams.get('room')).toBe('ABC123');
    expect(url.searchParams.get('role')).toBe('tv');
  });

  it('usa VITE_RELAY_URL cuando es pública/válida', () => {
    vi.stubEnv('VITE_RELAY_URL', 'wss://relay.example.com/ws');
    (globalThis.window as Window).location.href = 'https://game.example.com/index.html';

    expect(buildWebSocketUrl('ABC123')).toBe('wss://relay.example.com/ws?room=ABC123&role=tv');
  });

  it('ignora VITE_RELAY_URL local si la página es pública', () => {
    vi.stubEnv('VITE_RELAY_URL', 'ws://127.0.0.1:8787/ws');
    (globalThis.window as Window).location.href = 'https://game.example.com/index.html';

    expect(buildWebSocketUrl('ABC123')).toBe('wss://game.example.com/ws?room=ABC123&role=tv');
  });
});

describe('createTvRelayConnection', () => {
  it('no conecta con sala inválida', () => {
    const statuses: string[] = [];
    const conn = createTvRelayConnection({
      room: 'bad',
      onStatusChange: (status) => statuses.push(status),
      onMessage: () => {},
    });

    conn.connect();

    expect(statuses).toEqual(['error']);
    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it('conecta, recibe mensajes remotos y de peer, y reporta errores', () => {
    const statuses: Array<{ status: string; detail?: string }> = [];
    const messages: unknown[] = [];
    const peers: string[] = [];
    const conn = createTvRelayConnection({
      room: 'abc123',
      onStatusChange: (status, detail) => statuses.push({ status, detail }),
      onMessage: (message) => messages.push(message),
      onPeerChange: (event) => peers.push(event),
    });

    conn.connect();
    const socket = MockWebSocket.instances[0]!;
    expect(socket.url).toContain('room=ABC123');
    expect(statuses[0]).toEqual({ status: 'connecting', detail: undefined });

    socket.open();
    expect(statuses.at(-1)).toEqual({ status: 'connected', detail: undefined });

    socket.emit('message', { data: JSON.stringify({ type: 'move', dx: 1, dy: 0 }) });
    socket.emit('message', { data: JSON.stringify({ type: 'peer', event: 'joined' }) });
    socket.emit('message', { data: JSON.stringify({ type: 'peer', event: 'left' }) });
    socket.emit('message', { data: JSON.stringify({ type: 'error', message: 'Ups' }) });
    socket.emit('message', { data: 'no-json' });

    expect(messages).toEqual([{ type: 'move', dx: 1, dy: 0 }]);
    expect(peers).toEqual(['joined', 'left']);
    expect(statuses.at(-1)).toEqual({ status: 'error', detail: 'Ups' });
  });

  it('reconecta tras cierre inesperado pero no tras close() manual', () => {
    const statuses: string[] = [];
    const conn = createTvRelayConnection({
      room: 'ABC123',
      onStatusChange: (status) => statuses.push(status),
      onMessage: () => {},
    });

    conn.connect();
    const first = MockWebSocket.instances[0]!;
    first.open();
    first.emit('close');

    expect(statuses).toContain('reconnecting');
    expect(MockWebSocket.instances).toHaveLength(1);
    vi.advanceTimersByTime(1500);
    expect(MockWebSocket.instances).toHaveLength(2);

    conn.close();
    const second = MockWebSocket.instances[1]!;
    second.emit('close');
    vi.advanceTimersByTime(2000);
    expect(MockWebSocket.instances).toHaveLength(2);
  });
});
