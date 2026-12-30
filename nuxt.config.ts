// https://nuxt.com/docs/api/configuration/nuxt-config

// На GitHub Pages сайт открывается из подпапки /close-credit-card/ — её задаёт сборка
// через NUXT_APP_BASE_URL. Локально — корень
const base = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // Все данные живут в браузере (localStorage), сервер не нужен
  ssr: false,
  css: ['~/assets/main.css'],
  app: {
    baseURL: base,
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'План погашения кредиток',
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` },
        { rel: 'icon', href: `${base}favicon.ico`, sizes: 'any' },
        { rel: 'apple-touch-icon', href: `${base}apple-touch-icon.png` },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600&family=Unbounded:wght@500;700&display=swap' },
      ],
    },
  },
})
