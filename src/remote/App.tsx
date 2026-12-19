import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeRoomCode } from '../core/protocol';
import { pointers } from '../pointers';
import { loadPointerId, savePointerId } from '../pointers/storage';
import { TouchPad } from './TouchPad';
import { createRelayConnection, type ConnectionStatus } from './connection';

type ControlMode = 'joystick' | 'trackpad';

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

function isLandscapeOrientation(): boolean {
  if (window.matchMedia('(orientation: landscape)').matches) {
    return true;
  }
  // Fallback para navegadores que no reportan bien la orientación.
  return window.innerWidth > window.innerHeight;
}

export function App() {
  const [roomInput, setRoomInput] = useState(roomFromLocation);
  const [activeRoom, setActiveRoom] = useState(roomFromLocation);
  const [connectionState, setConnectionState] = useState<{
    room: string;
    status: ConnectionStatus;
    detail: string | null;
  }>({ room: '', status: 'idle', detail: null });
  const [selectedPointer, setSelectedPointer] = useState<string>(() => {
    const saved = loadPointerId();
    return saved && pointers.some((pointer) => pointer.id === saved)
      ? saved
      : (pointers[0]?.id ?? 'laser');
  });
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [mode, setMode] = useState<ControlMode>('joystick');
  const [isLandscape, setIsLandscape] = useState(isLandscapeOrientation);
  const connectionRef = useRef<ReturnType<typeof createRelayConnection> | null>(null);

  const room = useMemo(() => normalizeRoomCode(activeRoom), [activeRoom]);
  const status = connectionState.room === room ? connectionState.status : 'idle';
  const statusDetail = connectionState.room === room ? connectionState.detail : null;

  useEffect(() => {
    const updateOrientation = () => {
      setIsLandscape(isLandscapeOrientation());
    };

    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    const orientation = screen.orientation;
    orientation?.addEventListener('change', updateOrientation);

    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      orientation?.removeEventListener('change', updateOrientation);
    };
  }, []);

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
      return;
    }

    const connection = createRelayConnection({
      room,
      onStatusChange: (next, detail) => {
        setConnectionState({ room, status: next, detail: detail ?? null });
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

  // Al cambiar de modo, suelta el estado de movimiento en la tele.
  useEffect(() => {
    if (mode === 'trackpad') {
      connectionRef.current?.send({ type: 'move', dx: 0, dy: 0 });
    } else {
      connectionRef.current?.send({ type: 'targetRelease' });
    }
  }, [mode]);

  const connectToRoom = () => {
    const next = normalizeRoomCode(roomInput);
    setRoomInput(next);
    setActiveRoom(next);
  };

  const sendPointer = (id: string) => {
    setSelectedPointer(id);
    setAutoEnabled(false);
    savePointerId(id);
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

  const handleTarget = (x: number, y: number) => {
    if (autoEnabled) {
      setAutoEnabled(false);
    }
    connectionRef.current?.send({ type: 'target', x, y });
  };

  const handleRelease = () => {
    connectionRef.current?.send({ type: 'targetRelease' });
  };

  // En horizontal, solo el control a pantalla completa (sin distracciones).
  if (isLandscape) {
    return (
      <div className="relative h-dvh w-full overflow-hidden bg-zinc-950 text-zinc-100">
        <TouchPad
          key={mode}
          mode={mode}
          onMove={handleMove}
          onTarget={handleTarget}
          onRelease={handleRelease}
          disabled={!room}
          className="absolute inset-0 h-full w-full rounded-none border-0"
        />

        <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-start justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-black/55 px-3 py-2 text-xs text-zinc-200 ring-1 ring-white/10 backdrop-blur-sm">
            <span className={`h-2.5 w-2.5 rounded-full ${statusColor(status)}`} />
            <span className="max-w-[45vw] truncate">{statusDetail ?? statusLabel(status)}</span>
            {room ? <span className="font-mono text-white/60">{room}</span> : null}
          </div>

          <button
            type="button"
            onClick={() => setMode((current) => (current === 'joystick' ? 'trackpad' : 'joystick'))}
            className={`pointer-events-auto rounded-full px-3 py-2 text-xs font-semibold ring-1 backdrop-blur-sm transition ${
              mode === 'trackpad'
                ? 'bg-sky-300 text-zinc-950 ring-sky-200/60'
                : 'bg-black/55 text-zinc-100 ring-white/10'
            }`}
            aria-pressed={mode === 'trackpad'}
            aria-label="Cambiar modo de control"
          >
            {mode === 'trackpad' ? 'Modo: trackpad' : 'Modo: joystick'}
          </button>
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/40 px-3 py-1.5 text-[11px] text-white/65">
          {mode === 'trackpad' ? 'Toca un punto: el puntero irá allí' : 'Arrastra para mover el puntero'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh overflow-y-auto bg-zinc-950 text-zinc-100">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-5">
        <div className="flex items-center gap-2">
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
            placeholder="CÓDIGO"
            aria-label="Código de la tele"
            className="min-w-0 flex-1 rounded-xl bg-zinc-900 px-4 py-3 text-lg tracking-[0.25em] text-white ring-1 ring-white/10 outline-none placeholder:tracking-normal placeholder:text-zinc-600 focus:ring-2 focus:ring-emerald-400"
          />
          <button
            type="button"
            onClick={connectToRoom}
            className="rounded-xl bg-emerald-400 px-4 py-3 font-medium text-zinc-950 active:scale-[0.98]"
          >
            Conectar
          </button>
        </div>

        <div className="flex items-center gap-2 text-sm text-zinc-300" aria-live="polite">
          <span className={`h-2.5 w-2.5 rounded-full ${statusColor(status)}`} />
          <span>{statusDetail ?? statusLabel(status)}</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-zinc-400">Control</p>
          <div className="inline-flex rounded-xl bg-zinc-900 p-1 ring-1 ring-white/10">
            <button
              type="button"
              onClick={() => setMode('joystick')}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                mode === 'joystick' ? 'bg-emerald-400 text-zinc-950' : 'text-zinc-300'
              }`}
              aria-pressed={mode === 'joystick'}
            >
              Joystick
            </button>
            <button
              type="button"
              onClick={() => setMode('trackpad')}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                mode === 'trackpad' ? 'bg-sky-300 text-zinc-950' : 'text-zinc-300'
              }`}
              aria-pressed={mode === 'trackpad'}
            >
              Trackpad
            </button>
          </div>
        </div>

        <TouchPad
          key={mode}
          mode={mode}
          onMove={handleMove}
          onTarget={handleTarget}
          onRelease={handleRelease}
          disabled={!room}
          className="h-64"
        />

        <p className="text-xs text-zinc-500">
          {mode === 'trackpad'
            ? 'Trackpad: toca el punto de la pantalla al que quieres que vaya el puntero. En horizontal se muestra a pantalla completa.'
            : 'Joystick: arrastra desde el centro para mover el puntero. Pon el móvil en horizontal para usarlo a pantalla completa.'}
        </p>

        <div className="grid grid-cols-3 gap-2">
          {pointers.map((pointer) => {
            const selected = pointer.id === selectedPointer;
            return (
              <button
                key={pointer.id}
                type="button"
                onClick={() => sendPointer(pointer.id)}
                className={`rounded-xl px-2 py-3 text-center text-sm font-medium transition ${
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

        <button
          type="button"
          onClick={toggleAuto}
          className={`mt-auto w-full rounded-xl px-4 py-4 text-base font-semibold transition ${
            autoEnabled
              ? 'bg-amber-300 text-zinc-950'
              : 'bg-zinc-800 text-zinc-200 ring-1 ring-white/10'
          }`}
          aria-pressed={autoEnabled}
        >
          {autoEnabled ? 'Auto: activo' : 'Auto: apagado'}
        </button>
      </div>
    </div>
  );
}
