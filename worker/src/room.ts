import { isValidRoomCode, normalizeRoomCode, parseRemoteMessage } from '../../src/core/protocol';

type Role = 'tv' | 'remote';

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

function send(socket: WebSocket, message: ErrorMessage | WelcomeMessage | PeerMessage) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function closeWithError(socket: WebSocket, code: ErrorMessage['code'], message: string) {
  send(socket, { type: 'error', code, message });
  socket.close(1008, message);
}

function getAttachment(socket: WebSocket): SocketAttachment | null {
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
  private readonly ctx: DurableObjectState;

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

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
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
  }

  webSocketClose(ws: WebSocket): void {
    this.notifyPeerLeft(ws);
  }

  webSocketError(ws: WebSocket): void {
    this.notifyPeerLeft(ws);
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

  private relay(sender: WebSocket, message: string): void {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === sender) continue;
      if (socket.readyState !== WebSocket.OPEN) continue;
      socket.send(message);
    }
  }

  private broadcastPeer(sender: WebSocket, message: PeerMessage): void {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === sender) continue;
      send(socket, message);
    }
  }

  private notifyPeerLeft(ws: WebSocket): void {
    const attachment = getAttachment(ws);
    if (!attachment) return;
    this.broadcastPeer(ws, { type: 'peer', role: attachment.role, event: 'left' });
  }
}
