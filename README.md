# Cat Pounce

Webapp que muestra un puntero sobre fondo negro para que una gata lo persiga. Se controla con el teclado desde el navegador o con el móvil (mando web).

## Desarrollo

```bash
pnpm install
pnpm dev
```

- Tele (app principal): `http://localhost:5173/`
- Mando web (móvil): `http://localhost:5173/remote.html?room=ABC123`

El mando web necesita el relay WebSocket. En desarrollo:

```bash
pnpm worker:dev
```

El worker escucha por defecto en `http://127.0.0.1:8787` y la web en local se conecta sola a ese puerto.

## Emparejamiento (tarea 10)

- La tele genera un código de sala de 6 caracteres y lo muestra en pantalla junto a un QR.
- El QR apunta a `remote.html?room=CODIGO` (usa `VITE_REMOTE_URL` si está configurada; si no, usa el origen actual).
- Al conectar un móvil, el código se oculta automáticamente.
- Play/Pausa (o `P` en el navegador) muestra u oculta el código de emparejamiento.
- El relay solo reenvía mensajes válidos entre los miembros de la sala y limita cada sala a una tele y un móvil.
- Si se corta la conexión, tele y móvil reintentan automáticamente.

## Despliegue del relay + mando web (tarea 11)

El Worker (`worker/`) hace dos cosas:

- relay WebSocket en `/ws` (Durable Object `CatRoom`);
- sirve los assets estáticos del build (`dist/`), incluido `remote.html`.

### 1. Compilar la web

```bash
pnpm build
```

### 2. Desplegar

```bash
pnpm worker:deploy
```

Esto publica el worker y los assets estáticos. La URL quedará en la forma
`https://cat-pounce-relay.<tu-subdominio>.workers.dev`.

- Mando web: `https://cat-pounce-relay.<tu-subdominio>.workers.dev/remote.html`
- Health del relay: `https://cat-pounce-relay.<tu-subdominio>.workers.dev/health`
- WebSocket: `wss://cat-pounce-relay.<tu-subdominio>.workers.dev/ws?room=ABC123&role=remote`

### 3. Configurar la app de la tele para producción

Crea/edita `.env` con la URL pública del worker:

```env
VITE_RELAY_URL=wss://cat-pounce-relay.<tu-subdominio>.workers.dev/ws
VITE_REMOTE_URL=https://cat-pounce-relay.<tu-subdominio>.workers.dev/remote.html
```

Luego recompila la app de la tele (`pnpm build`) o ejecuta en desarrollo con ese `.env`.
Si `VITE_REMOTE_URL` no está definida pero `VITE_RELAY_URL` sí apunta a un host público, la tele genera el QR hacia `https://<host-del-relay>/remote.html?room=...`.

### Comprobación real (móvil + PC)

1. Despliega el worker (`pnpm worker:deploy`).
2. Arranca la tele en el navegador del PC (`pnpm dev`) con el `.env` apuntando al worker desplegado.
3. Escanea el QR con el móvil (o abre la URL del mando).
4. Mueve el dedo por el panel táctil: el puntero debe moverse en la tele.

## Scripts útiles

- `pnpm dev`: web en desarrollo
- `pnpm build`: compila la web
- `pnpm typecheck`: comprobación de tipos
- `pnpm worker:dev`: relay en local
- `pnpm worker:deploy`: despliega relay + mando web
