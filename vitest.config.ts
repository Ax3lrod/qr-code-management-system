import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    isolate: true,
    // Provide dummy env vars so modules that check them at import time don't throw
    env: {
      MONGODB_URI: 'mongodb://localhost:27017/test-vitest',
      DB_PROVIDER: 'mongodb',
      NEXT_PUBLIC_BASE_URL: 'http://localhost:3000',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/app/**', 'src/**/*.d.ts'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
