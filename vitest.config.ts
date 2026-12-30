import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Тесты чистой логики (расчёт плана, даты, миграции данных) — без запуска Nuxt
export default defineConfig({
  resolve: {
    alias: { '~': fileURLToPath(new URL('./app', import.meta.url)) },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
