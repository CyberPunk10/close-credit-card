/**
 * Автозаполнение: всё, что по плану должно было случиться в уже прошедшие дни,
 * записывается в журнал как выполненное. В конце полного месяца добавляются проценты.
 * Записи помечены как автоматические, их можно поправить или удалить.
 */
export function useAutopilot() {
  const { state, demo, addEntry } = useAppState()

  function run() {
    const st = state.value
    if (demo.value || !st.settings.autopilot) return
    const today = isoDate()

    // Первый запуск: прошлое не трогаем, начинаем с сегодняшнего дня
    if (!st.settings.autoThrough) {
      st.settings.autoThrough = today
      return
    }

    for (let guard = 0; st.settings.autoThrough < today && guard < 60; guard++) {
      const from = st.settings.autoThrough
      const month = from.slice(0, 7)
      const plan = buildPlan(st, parseDate(from))
      const m = plan.months[0]
      const logged = new Set(st.journal.map(j => j.planKey).filter(Boolean))

      if (m?.month === month) {
        for (const it of m.schedule) {
          if (it.date >= today || logged.has(it.key) || st.autoSkip.includes(it.key)) continue
          addEntry({ date: it.date, type: 'payment', cardId: it.cardId, amount: it.amount, planned: it.amount, note: '', auto: true, planKey: it.key })
        }
      }

      const end = monthEnd(month)
      if (end < today) {
        // Проценты — только за месяцы, которые автозаполнение прошло целиком
        if (m && from.endsWith('-01')) {
          for (const c of st.cards) {
            const int = m.cards[c.id]?.interest ?? 0
            const key = `${month}:int:${c.id}`
            if (int > 0 && !logged.has(key) && !st.autoSkip.includes(key)) {
              addEntry({ date: end, type: 'interest', cardId: c.id, amount: int, note: '', auto: true, planKey: key })
            }
          }
        }
        st.settings.autoThrough = monthStart(addMonths(month, 1))
      }
      else {
        st.settings.autoThrough = today
      }
    }
  }

  return { run }
}
