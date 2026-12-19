import { isValidRoomCode, normalizeRoomCode, parseRemoteMessage } from '../../src/core/protocol';

type Role = 'tv' | 'remote';

/** Superficie mínima de WebSocket que usa el relay (permite mocks simples en tests). */
interface RelaySocket {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

/** Tiempo de inactividad antes de cerrar la sala y vaciar su estado. */
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
/** Gracia para cerrar al compañero cuando un extremo abandona la sala. */
const ORPHAN_GRACE_MS = 5 * 1000;

interface SocketAttachment {
  room: string;
  role: Role;
}

interface ErrorMessage {
  type: 'error';
  code: 'invalid_room' | 'invalid_role' | 'room_full' | 'invalid_message';
  message: string;
}

interface WelcomeMessage {
  type: 'welcome';
  room: string;
  role: Role;
}

interface PeerMessage {
  type: 'peer';
  role: Role;
  event: 'joined' | 'left';
}

function isRole(value: string | null): value is Role {
  return value === 'tv' || value === 'remote';
}

function send(socket: RelaySocket, message: ErrorMessage | WelcomeMessage | PeerMessage) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function closeWithError(socket: RelaySocket, code: ErrorMessage['code'], message: string) {
  send(socket, { type: 'error', code, message });
  socket.close(1008, message);
}

function getAttachment(socket: RelaySocket): SocketAttachment | null {
  try {
    const value = socket.deserializeAttachment();
    if (
      typeof value === 'object' &&
      value !== null &&
      'room' in value &&
      'role' in value &&
      typeof (value as SocketAttachment).room === 'string' &&
      isRole((value as SocketAttachment).role)
    ) {
      return value as SocketAttachment;
    }
  } catch {
    // Sin adjunto o formato inesperado.
  }
  return null;
}

export class CatRoom {
  // Marca nominal exigida por las versiones actuales de los tipos de Workers.
  declare readonly [Rpc.__DURABLE_OBJECT_BRAND]: never;
  private readonly ctx: DurableObjectState;
  private alarmAt: number | null = null;
  private closingRoom = false;

  constructor(ctx: DurableObjectState) {
    this.ctx = ctx;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const room = normalizeRoomCode(url.searchParams.get('room') ?? '');
    const roleParam = url.searchParams.get('role');

    if (!isValidRoomCode(room)) {
      return Response.json(
        { type: 'error', code: 'invalid_room', message: 'Código de sala no válido.' },
        { status: 400 },
      );
    }

    if (!isRole(roleParam)) {
      return Response.json(
        { type: 'error', code: 'invalid_role', message: 'Rol no válido.' },
        { status: 400 },
      );
    }

    const upgrade = request.headers.get('Upgrade');
    if (upgrade?.toLowerCase() !== 'websocket') {
      return new Response('Se esperaba una conexión WebSocket.', { status: 426 });
    }

    // Solo se permite una tele y un móvil por sala. Si el mismo rol se reconecta,
    // se sustituye la conexión anterior.
    const existing = this.socketsByRole();
    const previous = existing[roleParam];
    if (previous) {
      try {
        previous.close(1000, 'Reemplazado por una nueva conexión.');
      } catch {
        // La conexión anterior ya podía estar cerrada.
      }
    }

    // Roles ya presentes (excepto el que se va a reemplazar) para avisar al recién llegado.
    const otherRoles = (Object.keys(existing) as Role[]).filter((role) => role !== roleParam);

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const attachment: SocketAttachment = { room, role: roleParam };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(attachment);

    send(server, { type: 'welcome', room, role: roleParam });
    for (const role of otherRoles) {
      // Informa al recién llegado de quién ya estaba en la sala (útil tras reconexión).
      send(server, { type: 'peer', role, event: 'joined' });
    }
    this.broadcastPeer(server, { type: 'peer', role: roleParam, event: 'joined' });

    // Una conexión nueva descarta cualquier cierre pendiente de la sala vacía.
    this.closingRoom = false;
    this.armCleanup(ROOM_IDLE_TTL_MS, true);

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: RelaySocket, message: string | ArrayBuffer): void {
    const attachment = getAttachment(ws);
    if (!attachment) {
      closeWithError(ws, 'invalid_message', 'Sesión no válida.');
      return;
    }

    if (typeof message !== 'string') {
      closeWithError(ws, 'invalid_message', 'El mensaje debe ser texto JSON.');
      return;
    }

    const parsed = parseRemoteMessage(message);
    if (!parsed) {
      closeWithError(ws, 'invalid_message', 'Formato de mensaje no válido.');
      return;
    }

    // Solo reenvía mensajes válidos al resto de miembros de la sala.
    this.relay(ws, JSON.stringify(parsed));
    this.armCleanup(ROOM_IDLE_TTL_MS);
  }

  webSocketClose(ws: RelaySocket): void {
    this.handleDeparture(ws);
  }

  webSocketError(ws: RelaySocket): void {
    this.handleDeparture(ws);
  }

  /** Cierra las conexiones y borra el estado de una sala que ya no se usa. */
  async alarm(): Promise<void> {
    this.alarmAt = null;
    this.closingRoom = true;

    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      try {
        socket.close(1000, 'Sala cerrada por inactividad.');
      } catch {
        // La conexión ya podía estar cerrada.
      }
    }

    const storage = this.ctx.storage;
    if (!storage) return;
    try {
      await storage.deleteAll();
    } catch {
      // No hay estado que borrar o la operación no está disponible.
    }
    try {
      await storage.deleteAlarm();
    } catch {
      // El alarm ya se ha consumido; no hace falta reprogramarlo.
    }
  }

  private handleDeparture(ws: RelaySocket): void {
    this.notifyPeerLeft(ws);
    // Los cierres provocados por el propio alarm no deben reprogramarlo.
    if (this.closingRoom) return;

    const attachment = getAttachment(ws);
    const remaining = this.ctx
      .getWebSockets()
      .filter((socket) => socket !== ws && socket.readyState === WebSocket.OPEN);

    // Si llegó otro cliente con el mismo rol, es una reconexión: no cerramos al compañero.
    const replaced = attachment
      ? remaining.some((socket) => getAttachment(socket)?.role === attachment.role)
      : false;

    this.armCleanup(replaced || remaining.length === 0 ? ROOM_IDLE_TTL_MS : ORPHAN_GRACE_MS);
  }

  /**
   * Programa el cierre de la sala. Sin `reset`, se conserva el alarm más próximo.
   * El storage puede no estar disponible en entornos de prueba simplificados.
   */
  private armCleanup(delayMs: number, reset = false): void {
    const storage = this.ctx.storage;
    if (!storage || typeof storage.setAlarm !== 'function') return;

    const target = Date.now() + delayMs;
    if (!reset && this.alarmAt !== null && this.alarmAt <= target) return;
    this.alarmAt = target;

    const scheduled =
      reset && typeof storage.deleteAlarm === 'function'
        ? storage.deleteAlarm().then(() => storage.setAlarm(target))
        : storage.setAlarm(target);

    void scheduled.catch(() => {
      this.alarmAt = null;
    });
  }

  private socketsByRole(): Partial<Record<Role, WebSocket>> {
    const result: Partial<Record<Role, WebSocket>> = {};
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = getAttachment(socket);
      if (attachment) {
        result[attachment.role] = socket;
      }
    }
    return result;
  }

  private relay(sender: RelaySocket, message: string): void {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === sender) continue;
      if (socket.readyState !== WebSocket.OPEN) continue;
      socket.send(message);
    }
  }

  private broadcastPeer(sender: RelaySocket, message: PeerMessage): void {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === sender) continue;
      send(socket, message);
    }
  }

  private notifyPeerLeft(ws: RelaySocket): void {
    const attachment = getAttachment(ws);
    if (!attachment) return;
    this.broadcastPeer(ws, { type: 'peer', role: attachment.role, event: 'left' });
  }
}
