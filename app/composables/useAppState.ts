import type { AppState, JournalEntry, Step } from '~/utils/types'

/** Общее состояние приложения и действия с ним. Загрузку и сохранение в браузер делает плагин persist */
export function useAppState() {
  const state = useState<AppState>('app', emptyState)
  /** Режим примера: показываем придуманные данные, свои не трогаем */
  const demo = useState('demo', () => false)
  /** Свои данные, пока открыт пример */
  const real = useState<AppState | null>('real', () => null)

  function enterDemo(step: Step = 'plan') {
    if (demo.value) return
    real.value = state.value
    state.value = exampleState(step)
    demo.value = true
  }

  function exitDemo() {
    if (!demo.value) return
    state.value = real.value!
    real.value = null
    demo.value = false
  }

  const card = (id: string) => state.value.cards.find(c => c.id === id)

  /** Провести запись по долгу карты; sign = -1 — отменить её */
  function apply(e: JournalEntry, sign: 1 | -1) {
    const c = card(e.cardId)
    if (c) c.debt += sign * debtDelta(e)
  }

  function addEntry(e: Omit<JournalEntry, 'id'>) {
    const entry = { ...e, id: uid() }
    state.value.journal.unshift(entry)
    apply(entry, 1)
  }

  function removeEntry(id: string) {
    const journal = state.value.journal
    const i = journal.findIndex(j => j.id === id)
    if (i < 0) return
    const [e] = journal.splice(i, 1)
    apply(e!, -1)
    // Удалённое вручную автозаполнение не должно вернуться само
    if (e!.planKey && !state.value.autoSkip.includes(e!.planKey)) state.value.autoSkip.push(e!.planKey)
  }

  /** Поправить запись: долг по карте пересчитывается */
  function editEntry(id: string, patch: Partial<Omit<JournalEntry, 'id'>>) {
    const e = state.value.journal.find(j => j.id === id)
    if (!e) return
    apply(e, -1)
    Object.assign(e, patch)
    apply(e, 1)
  }

  function removeCard(id: string) {
    state.value.cards = state.value.cards.filter(c => c.id !== id)
  }

  /** Заменить данные целиком (загрузка из файла, «Начать заново»): любая версия приводится к текущей */
  function replace(next: unknown) {
    state.value = normalize(next)
  }

  return { state, demo, real, enterDemo, exitDemo, card, addEntry, removeEntry, editEntry, removeCard, replace }
}
