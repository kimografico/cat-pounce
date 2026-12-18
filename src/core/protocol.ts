/** Mensajes que el móvil envía a la tele a través del relay. */
export type RemoteMessage =
  | { type: 'move'; dx: number; dy: number }
  | { type: 'pointer'; id: string }
  | { type: 'auto'; enabled: boolean };

export type RemoteMessageType = RemoteMessage['type'];

export const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/;

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidRoomCode(value: string): boolean {
  return ROOM_CODE_PATTERN.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Valida que un valor desconocido sea un RemoteMessage válido. */
export function isRemoteMessage(value: unknown): value is RemoteMessage {
  if (!isRecord(value) || typeof value.type !== 'string') {
    return false;
  }

  switch (value.type) {
    case 'move':
      return (
        isFiniteNumber(value.dx) &&
        isFiniteNumber(value.dy) &&
        Object.keys(value).length === 3
      );
    case 'pointer':
      return (
        typeof value.id === 'string' &&
        value.id.length > 0 &&
        Object.keys(value).length === 2
      );
    case 'auto':
      return typeof value.enabled === 'boolean' && Object.keys(value).length === 2;
    default:
      return false;
  }
}

/** Parsea JSON y devuelve el mensaje solo si es válido. */
export function parseRemoteMessage(text: string): RemoteMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }

  return isRemoteMessage(value) ? value : null;
}
