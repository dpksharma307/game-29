import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4129';

export default defineConfig({
  testDir: 'tests/browser',
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true },
    },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4129 --strictPort',
    url,
    // Never test a server left over from an older build.
    reuseExistingServer: false,
  },
});
