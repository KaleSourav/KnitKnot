import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vitest/config';

/**
 * Vitest configuration for Knotsnco.
 *
 * - `shared/**` + `server/**` run in the fast Node environment.
 * - `src/**` component tests run in jsdom (set per-file via `// @vitest-environment jsdom`).
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['shared/**/*.test.ts', 'server/**/*.test.ts', 'src/**/*.test.{ts,tsx}'],
    exclude: ['node_modules', 'dist', 'api'],
    setupFiles: ['./vitest.setup.ts'],
    testTimeout: 15000,
  },
});
