import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '.env') });

const authHeaders: Record<string, string> = {};
if (process.env.API_AUTH_TOKEN) {
  authHeaders['Authorization'] = `Bearer ${process.env.API_AUTH_TOKEN}`;
}
if (process.env.API_KEY) {
  const keyHeader = process.env.API_KEY_HEADER || 'X-API-Key';
  authHeaders[keyHeader] = process.env.API_KEY;
}

export default defineConfig({
  testDir: './tests',
  testIgnore: process.argv.some((arg) => arg.includes('generated'))
    ? ['**/unit/**']
    : ['**/generated/**', '**/unit/**'],
  timeout: 30000,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }]
  ],
  use: {
    baseURL: process.env.BASE_URL || 'https://restful-booker.herokuapp.com',
    extraHTTPHeaders: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...authHeaders,
    },
  },
});
