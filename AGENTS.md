# Cat Pounce

Webapp que muestra un puntero sobre fondo negro para que una gata lo persiga. Se controla con el teclado desde el navegador o con el móvil (mando web). Lee `spec.md` antes de empezar y trabaja solo en la tarea que te pida el usuario.

## Stack

Node 24, pnpm, React + TypeScript (strict) + Vite, Tailwind (solo el panel del móvil), Canvas 2D, Cloudflare Workers.

## Reglas

- No añadas dependencias que no estén en `package.json` o en `spec.md` sin preguntar.
- NO escribas ni ejecutes tests. Los tests se hacen al final, cuando el usuario haya validado el comportamiento y lo pida de forma explícita.
- NO ejecutes ESLint ni Prettier. El usuario los pasa manualmente al validar.
- Puedes ejecutar `pnpm typecheck` para comprobar que el código compila.
- `src/core` es lógica pura: no usa `document`, `window` ni `navigator`.
- No hagas refactors fuera de la tarea.
- Código y nombres en inglés; comentarios y textos de la interfaz en español.
- Al terminar, resume qué has cambiado y qué debe probar el usuario.
