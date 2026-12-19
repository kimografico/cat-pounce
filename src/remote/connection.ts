import type { RemoteMessage } from '../core/protocol';
import { isValidRoomCode, normalizeRoomCode } from '../core/protocol';

export type ConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export interface RelayConnectionOptions {
  room: string;
  onStatusChange: (status: ConnectionStatus, detail?: string) => void;
}

const RECONNECT_DELAY_MS = 1500;

function isPlaceholderRelayUrl(value: string): boolean {
  return /TU-SUBDOMINIO|TU-DOMINIO/i.test(value);
}

function isLocalHostName(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

export function buildWebSocketUrl(room: string): string {
  const url = new URL(window.location.href);
  const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';

  // En desarrollo, Vite sirve la web en otro puerto; el worker usa 8787 por defecto.
  // Se puede sobrescribir con VITE_RELAY_URL (por ejemplo ws://127.0.0.1:8787/ws).
  const configured = (import.meta.env.VITE_RELAY_URL as string | undefined)?.trim();
  if (configured && !isPlaceholderRelayUrl(configured)) {
    try {
      const relay = new URL(configured);
      const pageIsLocal = isLocalHostName(url.hostname);
      const relayIsLocal = isLocalHostName(relay.hostname);
      // Si el bundle se compiló con URL local pero se sirve desde un host público,
      // usa el host actual (el worker sirve el mando y el /ws en el mismo dominio).
      if (!(relayIsLocal && !pageIsLocal)) {
        relay.searchParams.set('room', room);
        relay.searchParams.set('role', 'remote');
        return relay.toString();
      }
    } catch {
      // Si la URL configurada no es válida, se usa el fallback.
    }
  }

  const host = isLocalHostName(url.hostname) ? `${url.hostname}:8787` : url.host;
  const relay = new URL(`${protocol}//${host}/ws`);
  relay.searchParams.set('room', room);
  relay.searchParams.set('role', 'remote');
  return relay.toString();
}

export function createRelayConnection(options: RelayConnectionOptions) {
  const room = normalizeRoomCode(options.room);
  let socket: WebSocket | null = null;
  let closedByUser = false;
  let reconnectTimer: number | null = null;
  let hasConnectedOnce = false;

  const clearReconnectTimer = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const scheduleReconnect = () => {
    if (closedByUser || reconnectTimer !== null) return;
    options.onStatusChange('reconnecting', 'Reconectando con la tele...');
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, RECONNECT_DELAY_MS);
  };

  const connect = () => {
    clearReconnectTimer();

    if (!isValidRoomCode(room)) {
      options.onStatusChange('error', 'El código debe tener 6 letras o números.');
      return;
    }

    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    options.onStatusChange(hasConnectedOnce ? 'reconnecting' : 'connecting');

    let nextSocket: WebSocket;
    try {
      nextSocket = new WebSocket(buildWebSocketUrl(room));
    } catch {
      options.onStatusChange('error', 'No se pudo crear la conexión.');
      return;
    }

    socket = nextSocket;

    nextSocket.addEventListener('open', () => {
      if (socket !== nextSocket) return;
      hasConnectedOnce = true;
      options.onStatusChange('connected');
    });

    nextSocket.addEventListener('message', (event) => {
      if (socket !== nextSocket) return;
      if (typeof event.data !== 'string') return;

      try {
        const message = JSON.parse(event.data) as { type?: string; code?: string; message?: string };
        if (message.type === 'error') {
          options.onStatusChange('error', message.message ?? 'Error de conexión.');
        }
      } catch {
        // Mensajes no JSON se ignoran.
      }
    });

    nextSocket.addEventListener('close', () => {
      if (socket !== nextSocket) return;
      socket = null;
      if (closedByUser) {
        options.onStatusChange('disconnected');
        return;
      }
      scheduleReconnect();
    });

    nextSocket.addEventListener('error', () => {
      if (socket !== nextSocket) return;
      // El cierre posterior se encarga de reconectar.
    });
  };

  const send = (message: RemoteMessage) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  };

  const close = () => {
    closedByUser = true;
    clearReconnectTimer();
    const current = socket;
    socket = null;
    if (current && (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING)) {
      current.close(1000, 'Mando cerrado');
    }
  };

  return { connect, send, close };
}
