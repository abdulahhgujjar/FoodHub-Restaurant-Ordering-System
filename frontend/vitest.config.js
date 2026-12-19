import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['web-server/**/*.test.js'],
    coverage: { include: ['web-server/**/*.js'], exclude: ['web-server/start.js'], reporter: ['text', 'json-summary', 'html'] },
  },
});
