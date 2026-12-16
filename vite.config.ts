import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts'],
    reporters: ['default', 'json'],
    // Read by scripts/rule-coverage.ts.
    outputFile: { json: 'reports/vitest.json' },
  },
});
