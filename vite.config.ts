import { cloudflareTest } from '@cloudflare/vitest-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, because GitHub Pages serves the game below /game-29/.
  base: './',
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/cloudflare/**'],
          // Simulations take longer than Vitest's usual 5 seconds on a slow computer.
          testTimeout: 60_000,
        },
      },
      {
        // Inside the runtime that Cloudflare uses, on this computer.
        plugins: [
          cloudflareTest({
            wrangler: { configPath: './wrangler.jsonc' },
            miniflare: { bindings: { CREATE_PASSWORD: 'test password', SPEED: '100' } },
          }),
        ],
        test: { name: 'cloudflare', include: ['tests/cloudflare/**/*.test.ts'], testTimeout: 60_000 },
      },
    ],
    reporters: ['default', 'json'],
    // Read by scripts/rule-coverage.ts.
    outputFile: { json: 'reports/vitest.json' },
  },
});
