# Plan de tests

Fase 1 ya está comiteada (`tests fase I`). Este plan cubre las fases pendientes.

## Fase II — Worker / relay (DO + entrypoint) ✅
- [x] `worker/src/room.ts`: rechaza petición sin upgrade websocket.
- [x] `worker/src/room.ts`: rechaza sala inválida / rol inválido.
- [x] `worker/src/room.ts`: acepta conexión válida, envía `welcome` y notifica `peer joined` al otro.
- [x] `worker/src/room.ts`: al reconectar el mismo rol, sustituye la conexión anterior.
- [x] `worker/src/room.ts`: reenvía solo mensajes `RemoteMessage` válidos al resto de la sala.
- [x] `worker/src/room.ts`: rechaza mensajes binarios / JSON inválido / formato inválido con error y cierre.
- [x] `worker/src/room.ts`: notifica `peer left` al cerrar o fallar una conexión.
- [x] `worker/src/index.ts`: `/health` responde OK.
- [x] `worker/src/index.ts`: `/ws` rechaza sala inválida.
- [x] `worker/src/index.ts`: `/ws` enruta a la Durable Object y el resto delega en `ASSETS`.

## Fase III — Conexiones cliente (TV / remoto) ✅
- [x] Extraer/utilizar lógica pura de construcción de URL WS (room/role, local/publico, `VITE_RELAY_URL`).
- [x] `src/tv/relay.ts`: estados, parseo de mensajes (`peer`, `error`, `RemoteMessage`), no reconecta tras cierre manual.
- [x] `src/remote/connection.ts`: estados, envío solo con socket abierto, no reconecta tras cierre manual.

## Fase IV — Contrato de punteros ✅
- [x] IDs únicos y no vacíos.
- [x] Nombres no vacíos.
- [x] Registro contiene los punteros esperados.
- [x] Cada puntero define `draw` y `rotates` booleano.

## Fase V — Ajustes finales de cobertura/config
- [ ] Ajustar config de tests/cobertura si hace falta para incluir worker/punteros.
- [ ] Verificar que toda la suite pasa.
- [ ] Dejar el plan actualizado.