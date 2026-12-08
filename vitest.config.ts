import { defineConfig } from 'vitest/config';

// Тесты гоняются в node-окружении: проверяем чистую логику (шаблоны, утилиты),
// без IndexedDB и DOM.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
