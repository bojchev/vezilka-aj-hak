import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  outputDir: '/private/tmp/glas-tests',
  use: { baseURL: 'http://127.0.0.1:4173', channel: 'chrome', viewport: { width: 1440, height: 960 } },
  webServer: process.argv.includes('logic')
    ? undefined
    : { command: 'npm run preview -- --host 127.0.0.1', port: 4173, reuseExistingServer: true },
  workers: 1,
})
