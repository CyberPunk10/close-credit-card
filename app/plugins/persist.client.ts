// Данные живут в браузере: свои — в localStorage, пример — в sessionStorage этой вкладки
// (переживает обновление страницы, но не закрытие вкладки)
import type { AppState } from '~/utils/types'

const KEY = 'close-credit-card:v1'
const DEMO_KEY = 'close-credit-card:demo'

function loadOwn(): AppState {
  const raw = localStorage.getItem(KEY)
  if (!raw) return emptyState()
  try {
    return normalize(JSON.parse(raw))
  }
  catch (e) {
    // Данные от более новой версии (например, откатили сайт) — формат не трогаем, берём как есть
    if (e instanceof NewerVersionError) return fillDefaults(JSON.parse(raw))
    // Прочитать не вышло — откладываем копию, прежде чем начать с чистого листа
    localStorage.setItem(`${KEY}:broken`, raw)
    return emptyState()
  }
}

function loadDemo(): AppState | null {
  const raw = sessionStorage.getItem(DEMO_KEY)
  if (!raw) return null
  try {
    return normalize(JSON.parse(raw))
  }
  catch {
    sessionStorage.removeItem(DEMO_KEY)
    return null
  }
}

export default defineNuxtPlugin(() => {
  const { state, demo, real } = useAppState()

  const own = loadOwn()
  const savedDemo = loadDemo()
  // Обновили страницу, находясь в примере, — остаёмся в нём, с правками и на том же шаге
  if (savedDemo) {
    real.value = own
    state.value = savedDemo
    demo.value = true
  }
  else {
    state.value = own
  }

  watch(state, (v) => {
    if (demo.value) sessionStorage.setItem(DEMO_KEY, JSON.stringify(v))
    else localStorage.setItem(KEY, JSON.stringify(v))
  }, { deep: true, immediate: true }) // сразу — чтобы данные, приведённые к новой версии, тоже сохранились
  // Вышли из примера — его правки больше не нужны
  watch(demo, (on) => {
    if (!on) sessionStorage.removeItem(DEMO_KEY)
  })
})
