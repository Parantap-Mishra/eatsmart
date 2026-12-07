import { defineConfig } from 'vitest/config';

// Unit tests for plain-TypeScript logic in src/lib (no React Native).
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
