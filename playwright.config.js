// System tests: drive real browsers against the whole running system.
// Start it first (npm run dev, or docker compose up), then: npm run test:e2e
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_URL || 'http://localhost:8080',
    // Uses a browser that is already installed (Edge on Windows)
    channel: process.env.E2E_BROWSER || 'msedge',
    screenshot: 'only-on-failure',
  },
});
