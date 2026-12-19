import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    // Integration tests share one test database, so run files one at a time
    fileParallelism: false,
    coverage: { include: ['src/**/*.js'], exclude: ['src/server.js', 'src/resetDb.js'], reporter: ['text', 'json-summary', 'html'] },
  },
});
