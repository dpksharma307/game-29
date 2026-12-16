import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4129';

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
  webServer: {
    command: 'npm run build && npm run preview -- --port 4129 --strictPort',
    url,
    // Never test a server left over from an older build.
    reuseExistingServer: false,
  },
});
