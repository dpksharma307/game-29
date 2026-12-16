import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, because GitHub Pages serves the game below /game-29/.
  base: './',
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts'],
    // Simulations take longer than Vitest's usual 5 seconds on a slow computer.
    testTimeout: 60_000,
    reporters: ['default', 'json'],
    // Read by scripts/rule-coverage.ts.
    outputFile: { json: 'reports/vitest.json' },
  },
});
