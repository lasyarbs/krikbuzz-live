import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/krikbuzz_test',
      JWT_SECRET: 'test-only-secret-value-that-is-longer-than-32-chars',
      CLIENT_ORIGIN: 'http://localhost:5173',
      SIMULATOR_ENABLED: 'false',
    },
  },
});
