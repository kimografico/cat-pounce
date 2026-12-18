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
        // remote.html se crea en la tarea 11 del spec; hasta entonces no se compila.
        ...(existsSync(remote) ? { remote } : {}),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
