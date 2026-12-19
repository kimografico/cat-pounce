import { describe, expect, it, vi } from 'vitest';
import worker, { type CatRoom } from './index';

describe('worker fetch', () => {
  it('responde health ok', async () => {
    const env = {
      CAT_ROOM: {} as DurableObjectNamespace<CatRoom>,
      ASSETS: { fetch: vi.fn() } as unknown as Fetcher,
    };

    const response = await worker.fetch(new Request('https://example.com/health'), env);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, service: 'cat-pounce-relay' });
  });

  it('rechaza /ws con sala inválida', async () => {
    const env = {
      CAT_ROOM: {
        idFromName: vi.fn(),
        get: vi.fn(),
      } as unknown as DurableObjectNamespace<CatRoom>,
      ASSETS: { fetch: vi.fn() } as unknown as Fetcher,
    };

    const response = await worker.fetch(new Request('https://example.com/ws?room=bad&role=tv'), env);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ type: 'error', code: 'invalid_room' });
    expect(env.CAT_ROOM.idFromName).not.toHaveBeenCalled();
  });

  it('enruta /ws a la Durable Object usando la sala normalizada', async () => {
    const doResponse = new Response('ok');
    const stub = { fetch: vi.fn().mockResolvedValue(doResponse) };
    const id = {} as DurableObjectId;
    const env = {
      CAT_ROOM: {
        idFromName: vi.fn().mockReturnValue(id),
        get: vi.fn().mockReturnValue(stub),
      } as unknown as DurableObjectNamespace<CatRoom>,
      ASSETS: { fetch: vi.fn() } as unknown as Fetcher,
    };

    const request = new Request('https://example.com/ws?room= abc123 &role=tv');
    const response = await worker.fetch(request, env);

    expect(env.CAT_ROOM.idFromName).toHaveBeenCalledWith('ABC123');
    expect(env.CAT_ROOM.get).toHaveBeenCalledWith(id);
    expect(stub.fetch).toHaveBeenCalledWith(request);
    expect(response).toBe(doResponse);
  });

  it('delegaa en ASSETS para rutas estáticas', async () => {
    const assetResponse = new Response('asset');
    const env = {
      CAT_ROOM: {} as DurableObjectNamespace<CatRoom>,
      ASSETS: { fetch: vi.fn().mockResolvedValue(assetResponse) } as unknown as Fetcher,
    };

    const request = new Request('https://example.com/remote.html?room=ABC123');
    const response = await worker.fetch(request, env);

    expect(env.ASSETS.fetch).toHaveBeenCalledWith(request);
    expect(response).toBe(assetResponse);
  });
});
