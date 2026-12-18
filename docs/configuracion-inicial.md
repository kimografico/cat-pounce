# Configuración del proyecto

Qué es cada archivo de la raíz, qué contiene y cuándo tendrás que tocarlo. Los archivos están pensados para que el proyecto arranque ya configurado: lo único que falta es el código, que se genera siguiendo las tareas de `spec.md`.

## Puesta en marcha

1. Instala Node 24 (`.nvmrc`) y activa pnpm con `corepack enable`.
2. Ejecuta `pnpm install`.
3. Copia `.env.example` a `.env` y rellena las URLs cuando tengas el relay desplegado.
4. Abre la carpeta en VS Code y acepta instalar las extensiones recomendadas de Prettier y ESLint.

## Dependencias y scripts

### `package.json`

Define el nombre (`cat-pounce`), las dependencias y los scripts. Fija pnpm con `packageManager` y exige Node 24 o superior con `engines`, porque la CLI de Capacitor 9 lo necesita.

| Script                              | Qué hace                                                         |
| ----------------------------------- | ---------------------------------------------------------------- |
| `pnpm dev`                          | Servidor de desarrollo de Vite.                                  |
| `pnpm build`                        | Comprueba tipos con `tsc` y compila a `dist/`.                   |
| `pnpm typecheck`                    | Solo comprueba tipos (es lo único que el agente puede ejecutar). |
| `pnpm lint` / `lint:fix`            | Pasa ESLint, sin o con arreglos automáticos.                     |
| `pnpm format` / `format:check`      | Formatea con Prettier o solo comprueba.                          |
| `pnpm test` / `test:watch`          | Vitest, una vez o en modo vigilancia.                            |
| `pnpm cap:sync`                     | Compila y copia `dist/` al proyecto Android.                     |
| `pnpm cap:open`                     | Abre `android/` en Android Studio.                               |
| `pnpm worker:dev` / `worker:deploy` | Arranca o despliega el relay (`worker/`, tarea 10).              |

Dependencias de la app: React, Capacitor (`core`, `android`, `app` para el botón Atrás del mando) y `qrcode` para el código QR de emparejamiento.

Dependencias de desarrollo: Vite y su plugin de React, TypeScript, Tailwind, Vitest, ESLint (con `typescript-eslint` y `react-hooks`), Prettier (con el plugin de Tailwind) y Wrangler.

**TypeScript está en la 6.0, no en la 7.** La versión de `typescript-eslint` instalada acepta TypeScript hasta la 6.0, así que subir a la 7 rompería ESLint. Antes de actualizarlo, comprueba que `typescript-eslint` ya lo soporte.

**Wrangler va una versión por detrás de la última.** pnpm 12 evita por defecto las versiones recién publicadas y, con la última de Wrangler, la instalación pedía una excepción. Si en el futuro ves un aviso parecido, espera unos días o fija una versión algo más antigua.

### `pnpm-workspace.yaml`

Configuración de pnpm. Aquí solo aprueba que `esbuild` y `workerd` ejecuten sus scripts de instalación; sin esto, pnpm 12 interrumpe `pnpm install`.

### `pnpm-lock.yaml`

Versiones exactas probadas con esta configuración. No se edita a mano; se sube a git.

## Entorno

### `.nvmrc`

Versión de Node (24). Con nvm, `nvm use` la activa.

### `.env.example`

Plantilla de variables de entorno. Se copia a `.env` (que git ignora) y se rellena:

- `VITE_RELAY_URL`: dirección WebSocket del relay de Cloudflare.
- `VITE_REMOTE_URL`: dirección pública de `remote.html`, la que abre el QR de la tele.

Las variables que empiezan por `VITE_` quedan visibles en el código del navegador, así que no pongas secretos ahí.

## Calidad de código

### `eslint.config.js`

Reglas de ESLint 10 (formato "flat"):

- Base recomendada de JavaScript, de TypeScript y de hooks de React.
- `import type` obligatorio para tipos y aviso al usar `any`.
- `src/core` no puede usar `document`, `window` ni `navigator`, para mantener esa lógica pura.
- Ignora `dist`, `android`, `.wrangler` y `node_modules`.
- `eslint-config-prettier` va el último para que ESLint no discuta con Prettier.

### `.prettierrc`

Estilo: punto y coma, comillas simples, comas finales, 100 columnas, 2 espacios y saltos de línea `lf`. Incluye el plugin que ordena las clases de Tailwind y apunta a `src/index.css`; por eso ese archivo debe existir.

### `.prettierignore`

Carpetas y archivos que Prettier no toca: `node_modules`, `dist`, `android`, `.wrangler` y el lockfile.

### `.editorconfig`

Ajustes básicos que casi todos los editores respetan: UTF-8, `lf`, 2 espacios, línea final y sin espacios sobrantes (salvo en Markdown).

### `.gitattributes`

Fuerza `lf` en todo el repositorio. Es importante en Windows para que scripts como `gradlew` no se rompan por saltos de línea `crlf`.

### `.vscode/extensions.json`

Recomienda las extensiones de Prettier, ESLint y Tailwind CSS; VS Code te las ofrece al abrir la carpeta.

### `.vscode/settings.json`

Formatea con Prettier al guardar, arregla lo que ESLint pueda y usa el TypeScript del proyecto. Así el código que genere el agente queda formateado cuando lo abras, aunque él no ejecute Prettier.

## Compilación

### `tsconfig.json`

TypeScript estricto para `src/` y los archivos de configuración. Incluye `noUncheckedIndexedAccess`, que obliga a comprobar los accesos a arrays. No emite archivos: de eso se encarga Vite.

### `vite.config.ts`

Plugins de React y Tailwind, rutas relativas (`base: './'`, necesario dentro del APK) y la configuración de Vitest. Compila `index.html` (la tele) y, cuando exista, `remote.html` (el móvil).

### `capacitor.config.ts`

Identificador de la app (`com.kimografico.catpounce`), nombre ("Cat Pounce"), carpeta compilada (`dist`) y fondo negro. Cámbialo antes de `cap add android` si quieres otro identificador, porque después cuesta más.

### `src/index.css`

Solo importa Tailwind. Es el punto de partida de los estilos y lo necesita el plugin de Prettier.

### `.gitignore`

Deja fuera de git dependencias, `dist`, `.env` (pero no `.env.example`), `.wrangler` y archivos del sistema. La carpeta `android/` trae su propio `.gitignore`.

## Agentes

### `opencode.json`

Permisos de OpenCode. Con la sintaxis de OpenCode 1:

- Permite ver el estado de git y ejecutar `pnpm typecheck`.
- Bloquea `git push`, ESLint, Prettier y Vitest, para cumplir las reglas de `AGENTS.md`.
- Pide confirmación para cualquier otro comando.
- Permite leer `.env.example`, pero no `.env`.

Cuando llegue la fase de tests, relaja las líneas de `pnpm test*` y `vitest`.

### `AGENTS.md`

Instrucciones que OpenCode lee en cada sesión: stack, reglas y qué no hacer. Los tests se dejan para el final y ESLint y Prettier los pasas tú.

### `spec.md`

Especificación y lista de tareas. Es lo primero que lee el agente.
