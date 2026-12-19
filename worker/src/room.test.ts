import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatRoom } from './room';

type Listener = (event: { data?: unknown }) => void;

class MockResponse {
  status: number;
  webSocket: unknown;
  private body: unknown;

  constructor(body: unknown = null, init: { status?: number; webSocket?: unknown } = {}) {
    this.status = init.status ?? 200;
    this.webSocket = init.webSocket;
    this.body = body;
  }

  async json() {
    if (typeof this.body === 'string') return JSON.parse(this.body) as unknown;
    return this.body;
  }

  async text() {
    return typeof this.body === 'string' ? this.body : JSON.stringify(this.body);
  }

  static json(value: unknown, init: { status?: number } = {}) {
    return new MockResponse(JSON.stringify(value), { status: init.status ?? 200 });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

class MockSocket {
  readyState = 1;
  sent: string[] = [];
  attachment: unknown;
  closed: { code?: number; reason?: string } | null = null;
  private listeners = new Map<string, Listener[]>();
  accepted = false;

  static OPEN = 1;
  static CLOSED = 3;

  send(data: string) {
    this.sent.push(data);
  }

  close(code?: number, reason?: string) {
    this.closed = { code, reason };
    this.readyState = MockSocket.CLOSED;
  }

  serializeAttachment(value: unknown) {
    this.attachment = value;
  }

  deserializeAttachment() {
    return this.attachment;
  }

  addEventListener(type: string, listener: Listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
}

class MockWebSocketPair {
  0: MockSocket;
  1: MockSocket;

  constructor() {
    this[0] = new MockSocket();
    this[1] = new MockSocket();
  }
}

function createCtx() {
  const sockets: MockSocket[] = [];
  return {
    sockets,
    ctx: {
      acceptWebSocket(socket: MockSocket) {
        socket.accepted = true;
        sockets.push(socket);
      },
      getWebSockets() {
        return [...sockets];
      },
    } as unknown as DurableObjectState,
  };
}

function makeRequest(url: string, headers: Record<string, string> = {}) {
  return new Request(url, { headers });
}

function parseMessages(socket: MockSocket) {
  return socket.sent.map((value) => JSON.parse(value) as Record<string, unknown>);
}

function setup() {
  vi.stubGlobal('WebSocketPair', MockWebSocketPair as unknown as typeof WebSocketPair);
  vi.stubGlobal('Response', MockResponse as unknown as typeof Response);
  return createCtx();
}

describe('CatRoom', () => {
  it('rechaza peticiones que no son websocket', async () => {
    const { ctx } = setup();
    const room = new CatRoom(ctx);

    const response = await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv'));

    expect(response.status).toBe(426);
  });

  it('rechaza sala o rol inválidos', async () => {
    const { ctx } = setup();
    const room = new CatRoom(ctx);

    const badRoom = await room.fetch(
      makeRequest('https://example.com/ws?room=bad&role=tv', { Upgrade: 'websocket' }),
    );
    const badRole = await room.fetch(
      makeRequest('https://example.com/ws?room=ABC123&role=nope', { Upgrade: 'websocket' }),
    );

    expect(badRoom.status).toBe(400);
    expect(await badRoom.json()).toMatchObject({ code: 'invalid_room' });
    expect(badRole.status).toBe(400);
    expect(await badRole.json()).toMatchObject({ code: 'invalid_role' });
  });

  it('acepta una conexión válida, envía welcome y avisa al otro miembro', async () => {
    const { ctx, sockets } = setup();
    const room = new CatRoom(ctx);

    const tvResponse = await room.fetch(
      makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }),
    );
    expect(tvResponse.status).toBe(101);
    expect(sockets).toHaveLength(1);

    const remoteResponse = await room.fetch(
      makeRequest('https://example.com/ws?room=ABC123&role=remote', { Upgrade: 'websocket' }),
    );
    expect(remoteResponse.status).toBe(101);
    expect(sockets).toHaveLength(2);

    const tvMessages = parseMessages(sockets[0]!);
    const remoteMessages = parseMessages(sockets[1]!);

    expect(tvMessages).toContainEqual({ type: 'welcome', room: 'ABC123', role: 'tv' });
    expect(tvMessages).toContainEqual({ type: 'peer', role: 'remote', event: 'joined' });
    expect(remoteMessages).toContainEqual({ type: 'welcome', room: 'ABC123', role: 'remote' });
    expect(remoteMessages).toContainEqual({ type: 'peer', role: 'tv', event: 'joined' });
  });

  it('sustituye una conexión anterior del mismo rol', async () => {
    const { ctx, sockets } = setup();
    const room = new CatRoom(ctx);

    await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }));
    const first = sockets[0]!;
    await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }));

    expect(first.closed).toEqual({ code: 1000, reason: 'Reemplazado por una nueva conexión.' });
    expect(sockets).toHaveLength(2);
  });

  it('reenvía solo mensajes válidos al resto de la sala', async () => {
    const { ctx, sockets } = setup();
    const room = new CatRoom(ctx);

    await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }));
    await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=remote', { Upgrade: 'websocket' }));

    const tv = sockets[0]!;
    const remote = sockets[1]!;
    remote.sent = [];

    room.webSocketMessage(tv, JSON.stringify({ type: 'move', dx: 1, dy: -1 }));

    expect(parseMessages(remote)).toEqual([{ type: 'move', dx: 1, dy: -1 }]);
    expect(parseMessages(tv).filter((m) => m.type === 'move')).toEqual([]);
  });

  it('rechaza mensajes binarios, JSON inválido o formato inválido', async () => {
    const { ctx, sockets } = setup();
    const room = new CatRoom(ctx);

    await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }));
    const tv = sockets[0]!;

    room.webSocketMessage(tv, new ArrayBuffer(2));
    expect(parseMessages(tv).at(-1)).toMatchObject({ type: 'error', code: 'invalid_message' });
    expect(tv.closed?.code).toBe(1008);

    const { ctx: ctx2, sockets: sockets2 } = setup();
    const room2 = new CatRoom(ctx2);
    await room2.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }));
    const tv2 = sockets2[0]!;
    room2.webSocketMessage(tv2, 'no-json');
    expect(parseMessages(tv2).at(-1)).toMatchObject({ code: 'invalid_message' });

    const { ctx: ctx3, sockets: sockets3 } = setup();
    const room3 = new CatRoom(ctx3);
    await room3.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }));
    const tv3 = sockets3[0]!;
    room3.webSocketMessage(tv3, JSON.stringify({ type: 'move', dx: 1 }));
    expect(parseMessages(tv3).at(-1)).toMatchObject({ code: 'invalid_message' });
  });

  it('notifica peer left al cerrar o fallar una conexión', async () => {
    const { ctx, sockets } = setup();
    const room = new CatRoom(ctx);

    await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=tv', { Upgrade: 'websocket' }));
    await room.fetch(makeRequest('https://example.com/ws?room=ABC123&role=remote', { Upgrade: 'websocket' }));
    const tv = sockets[0]!;
    const remote = sockets[1]!;
    tv.sent = [];

    room.webSocketClose(remote);
    expect(parseMessages(tv)).toContainEqual({ type: 'peer', role: 'remote', event: 'left' });

    tv.sent = [];
    room.webSocketError(remote);
    // El attachment sigue presente en el mock; el comportamiento es notificar de nuevo.
    expect(parseMessages(tv)).toContainEqual({ type: 'peer', role: 'remote', event: 'left' });
  });
});
