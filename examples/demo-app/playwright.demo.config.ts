import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: /login-e2e\.spec\.ts/,
  timeout: 30000,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: '../../playwright-demo-ui-report', open: 'never' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4000',
    screenshot: 'on',
    trace: 'on',
  },
  webServer: {
    command: 'node --experimental-strip-types examples/demo-app/server.ts',
    url: 'http://127.0.0.1:4000/health',
    reuseExistingServer: true,
    cwd: '../..',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
