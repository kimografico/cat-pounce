import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const root = import.meta.dirname;
const remote = resolve(root, 'remote.html');

export default defineConfig({
  // Rutas relativas para que el build funcione servido desde subrutas.
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        // Segunda entrada: el mando web se compila junto a la tele.
        ...(existsSync(remote) ? { remote } : {}),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'worker/src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // La cobertura se mide sobre la lógica pura; también hay tests de conexiones y del worker.
      include: ['src/core/**/*.ts'],
      thresholds: {
        statements: 85,
        branches: 85,
        functions: 85,
        lines: 85,
      },
    },
  },
});
