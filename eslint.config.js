import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'android', 'coverage', '.wrangler', 'node_modules']),

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: { globals: globals.browser },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },

  // Ficheros de configuración: se ejecutan en Node, no en el navegador.
  {
    files: ['*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },

  // src/core es lógica pura: no puede tocar el DOM (ver spec.md).
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'document', message: 'src/core no puede usar el DOM.' },
        { name: 'window', message: 'src/core no puede usar el DOM.' },
        { name: 'navigator', message: 'src/core no puede usar el DOM.' },
      ],
    },
  },

  // Debe ir el último: desactiva las reglas de ESLint que chocan con Prettier.
  prettier,
]);
