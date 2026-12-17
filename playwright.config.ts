import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4129';
const tableServer = 'http://localhost:4130';

export default defineConfig({
  testDir: 'tests/browser',
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
    // Cards stand still, so that their places can be measured. One test turns motion on.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true },
    },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
    // Other engines only play a deal, to find what they do differently. Firefox has a
    // command of its own, because macOS may stop a program from starting it.
    ...(process.env.FIREFOX
      ? [{ name: 'firefox', use: { browserName: 'firefox' as const }, testMatch: /engines/ }]
      : []),
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: /engines/ },
  ],
  webServer: [
    {
    // The published build, and below /development/ the only build that can show the
    // table from another seat or with friends. One server has both, because Vite allows one at a time.
    command: [
      'npm run build -- --outDir reports/site --emptyOutDir',
      `VITE_VOICE=on VITE_TABLE_SERVER=${tableServer} NODE_ENV=development npm run build -- --outDir reports/site/development`,
      // The build that is published, except that it is never asked to open a table here.
      'npm run build -- --mode release --outDir reports/site/release',
      'npm run preview -- --outDir reports/site --port 4129 --strictPort',
    ].join(' && '),
    url,
    // Never test a server left over from an older build.
    reuseExistingServer: false,
    },
    {
      // The table server, with shorter pauses and without limits for one address.
      command: [
        'npx wrangler dev --port 4130 --inspector-port 0 --persist-to reports/tables --log-level error',
        `--var ORIGINS:${url} --var LIMITS:off --var SPEED:10 --var CLOCK_SPEED:3`,
      ].join(' '),
      port: 4130,
      reuseExistingServer: false,
    },
  ],
});
