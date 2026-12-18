import { isValidRoomCode, normalizeRoomCode } from '../../src/core/protocol';
import { CatRoom } from './room';

export { CatRoom };

interface Env {
  CAT_ROOM: DurableObjectNamespace<CatRoom>;
  /** Assets estáticos (remote.html, etc.) servidos por Wrangler. */
  ASSETS: Fetcher;
}

function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ type: 'error', code, message }, { status });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'cat-pounce-relay' });
    }

    if (url.pathname === '/ws') {
      const room = normalizeRoomCode(url.searchParams.get('room') ?? '');
      if (!isValidRoomCode(room)) {
        return jsonError(400, 'invalid_room', 'Código de sala no válido.');
      }

      const id = env.CAT_ROOM.idFromName(room);
      const stub = env.CAT_ROOM.get(id);
      return stub.fetch(request);
    }

    // El resto son assets estáticos (mando web, etc.).
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
