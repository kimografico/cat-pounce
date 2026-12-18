import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeRoomCode } from '../core/protocol';
import { pointers } from '../pointers';
import { TouchPad } from './TouchPad';
import { createRelayConnection, type ConnectionStatus } from './connection';

function roomFromLocation(): string {
  const params = new URLSearchParams(window.location.search);
  return normalizeRoomCode(params.get('room') ?? '');
}

function statusLabel(status: ConnectionStatus): string {
  switch (status) {
    case 'idle':
      return 'Introduce el código de la tele.';
    case 'connecting':
      return 'Conectando...';
    case 'connected':
      return 'Conectado a la tele.';
    case 'reconnecting':
      return 'Conexión perdida. Reintentando...';
    case 'disconnected':
      return 'Desconectado.';
    case 'error':
      return 'No se pudo conectar.';
  }
}

function statusColor(status: ConnectionStatus): string {
  switch (status) {
    case 'connected':
      return 'bg-emerald-400';
    case 'connecting':
    case 'reconnecting':
      return 'bg-amber-400';
    case 'error':
      return 'bg-red-400';
    default:
      return 'bg-zinc-500';
  }
}

export function App() {
  const [roomInput, setRoomInput] = useState(roomFromLocation);
  const [activeRoom, setActiveRoom] = useState(roomFromLocation);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [statusDetail, setStatusDetail] = useState<string | null>(null);
  const [selectedPointer, setSelectedPointer] = useState<string>(pointers[0]?.id ?? 'laser');
  const [autoEnabled, setAutoEnabled] = useState(false);
  const connectionRef = useRef<ReturnType<typeof createRelayConnection> | null>(null);

  const room = useMemo(() => normalizeRoomCode(activeRoom), [activeRoom]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (room) {
      url.searchParams.set('room', room);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState(null, '', url);
  }, [room]);

  useEffect(() => {
    connectionRef.current?.close();
    connectionRef.current = null;

    if (!room) {
      setStatus('idle');
      setStatusDetail(null);
      return;
    }

    const connection = createRelayConnection({
      room,
      onStatusChange: (next, detail) => {
        setStatus(next);
        setStatusDetail(detail ?? null);
      },
    });
    connectionRef.current = connection;
    connection.connect();

    return () => {
      connection.close();
      if (connectionRef.current === connection) {
        connectionRef.current = null;
      }
    };
  }, [room]);

  const connectToRoom = () => {
    const next = normalizeRoomCode(roomInput);
    setRoomInput(next);
    setActiveRoom(next);
  };

  const sendPointer = (id: string) => {
    setSelectedPointer(id);
    setAutoEnabled(false);
    connectionRef.current?.send({ type: 'pointer', id });
  };

  const toggleAuto = () => {
    const next = !autoEnabled;
    setAutoEnabled(next);
    connectionRef.current?.send({ type: 'auto', enabled: next });
  };

  const handleMove = (dx: number, dy: number) => {
    if (autoEnabled) {
      setAutoEnabled(false);
    }
    connectionRef.current?.send({ type: 'move', dx, dy });
  };

  return (
    <div className="min-h-full bg-zinc-950 text-zinc-100">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-4 px-4 py-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.25em] text-zinc-400 uppercase">Cat Pounce</p>
            <h1 className="text-2xl font-semibold">Mando</h1>
          </div>
          <div className="rounded-full bg-zinc-900 px-3 py-1 text-sm text-zinc-300">
            {room || 'SIN SALA'}
          </div>
        </header>

        <section className="rounded-2xl bg-zinc-900/80 p-4 ring-1 ring-white/10">
          <label className="block text-sm text-zinc-300" htmlFor="room-code">
            Código de la tele
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="room-code"
              value={roomInput}
              onChange={(event) => setRoomInput(normalizeRoomCode(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') connectToRoom();
              }}
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={6}
              placeholder="ABC123"
              className="min-w-0 flex-1 rounded-xl bg-zinc-950 px-4 py-3 text-lg tracking-[0.25em] text-white ring-1 ring-white/10 outline-none placeholder:tracking-normal placeholder:text-zinc-600 focus:ring-2 focus:ring-emerald-400"
            />
            <button
              type="button"
              onClick={connectToRoom}
              className="rounded-xl bg-emerald-400 px-4 py-3 font-medium text-zinc-950 active:scale-[0.98]"
            >
              Conectar
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm text-zinc-300" aria-live="polite">
            <span className={`h-2.5 w-2.5 rounded-full ${statusColor(status)}`} />
            <span>{statusDetail ?? statusLabel(status)}</span>
          </div>
        </section>

        <section className="rounded-2xl bg-zinc-900/80 p-4 ring-1 ring-white/10">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-zinc-200">Panel táctil</h2>
            <span className="text-xs text-zinc-400">Arrastra para mover</span>
          </div>
          <TouchPad onMove={handleMove} disabled={!room} />
          <p className="mt-3 text-xs text-zinc-400">
            El movimiento se envía a la tele mientras mantienes el dedo sobre el panel.
          </p>
        </section>

        <section className="rounded-2xl bg-zinc-900/80 p-4 ring-1 ring-white/10">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-zinc-200">Puntero</h2>
            <button
              type="button"
              onClick={toggleAuto}
              className={`rounded-full px-3 py-2 text-sm font-medium transition ${
                autoEnabled
                  ? 'bg-amber-300 text-zinc-950'
                  : 'bg-zinc-800 text-zinc-200 ring-1 ring-white/10'
              }`}
              aria-pressed={autoEnabled}
            >
              {autoEnabled ? 'Auto: activo' : 'Auto: apagado'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {pointers.map((pointer) => {
              const selected = pointer.id === selectedPointer;
              return (
                <button
                  key={pointer.id}
                  type="button"
                  onClick={() => sendPointer(pointer.id)}
                  className={`rounded-xl px-3 py-3 text-left text-sm font-medium transition ${
                    selected
                      ? 'bg-white text-zinc-950'
                      : 'bg-zinc-800 text-zinc-200 ring-1 ring-white/10 active:bg-zinc-700'
                  }`}
                  aria-pressed={selected}
                >
                  {pointer.name}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-zinc-400">
            Al tocar el panel o elegir un puntero, el modo automático se desactiva.
          </p>
        </section>
      </div>
    </div>
  );
}
