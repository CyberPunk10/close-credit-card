// https://nuxt.com/docs/api/configuration/nuxt-config

// На GitHub Pages сайт открывается из подпапки /close-credit-card/ — её задаёт сборка
// через NUXT_APP_BASE_URL. Локально — корень
const base = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // Все данные живут в браузере (localStorage), сервер не нужен
  ssr: false,
  // Шрифты лежат вместе с сайтом: без запросов к Google и без интернета
  css: ['@fontsource-variable/onest', '@fontsource-variable/unbounded', '~/assets/main.css'],
  modules: ['@vite-pwa/nuxt'],
  // Установка на телефон и работа без интернета: все файлы сайта кешируются при первом заходе
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'План погашения кредиток',
      short_name: 'Кредитки',
      description: 'План погашения кредитных карт. Данные хранятся только в браузере.',
      lang: 'ru',
      theme_color: '#15212d',
      background_color: '#15212d',
      display: 'standalone',
      icons: [
        { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    generateSW: {
      navigateFallback: base,
      globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,txt}'],
    },
  },
  app: {
    baseURL: base,
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'План погашения кредиток',
      meta: [{ name: 'theme-color', content: '#15212d' }],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` },
        { rel: 'icon', href: `${base}favicon.ico`, sizes: 'any' },
        { rel: 'apple-touch-icon', href: `${base}apple-touch-icon.png` },
        // Манифест — прямо в странице: браузер видит его сразу и может предложить установку
        { rel: 'manifest', href: `${base}manifest.webmanifest` },
      ],
    },
  },
})
