const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './frontend/test',
  use: {
    baseURL: 'http://127.0.0.1:14173',
    channel: process.env.P38_BROWSER_CHANNEL || undefined
  },
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 14173 --strictPort',
    url: 'http://127.0.0.1:14173'
  }
});
