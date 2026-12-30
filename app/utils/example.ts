import type { AppState, Flow, JournalEntry, Step } from './types'
import { addMonths, isoDate, nextDayOfMonth, pad, uid, ym } from './format'
import { emptyCard, emptyState } from './state'

/** Придуманные карты и доходы для режима «Пример». step — на каком шаге открыть */
export function exampleState(step: Step = 'plan'): AppState {
  const base = emptyState()
  const flow = (name: string, amount: number, day: number | null): Flow => ({ id: uid(), name, amount, day })
  return {
    ...base,
    cards: [
      {
        ...emptyCard(), id: 'tinkoff', name: 'Тинькофф', color: '#F2C230',
        limit: 160_000, debt: 130_000, nextDue: nextDayOfMonth(22), minPayment: 4_800, gracePayment: 80_000, apr: 61.9,
        note: 'Проверьте ставку и платежи в приложении банка.',
      },
      {
        ...emptyCard(), id: 'ozon', name: 'Озон', color: '#2D5BE3',
        limit: 100_000, debt: 0, nextDue: nextDayOfMonth(20),
        note: 'Проверьте ставку и платежи в приложении банка.',
      },
      {
        ...emptyCard(), id: 'sovcom', name: 'Совкомбанк', color: '#C4473A',
        limit: 60_000, debt: 30_000, nextDue: nextDayOfMonth(5), apr: 0,
        note: 'Снять можно 2 раза в месяц по 30 000 ₽ в разные дни, 500 ₽ за каждое снятие. Лимит и ставку укажите свои.',
      },
    ],
    incomes: [flow('Зарплата', 60_000, 6), flow('Аванс', 40_000, 20)],
    expenses: [
      flow('Жильё', 35_000, 8),
      flow('Продукты', 25_000, 21),
      flow('Транспорт', 5_000, 6),
      flow('Связь и интернет', 1_500, 15),
    ],
    settings: { ...base.settings, reserve: 2_000, onboarded: true, step, autoThrough: isoDate() },
    journal: exampleHistory('tinkoff', 'sovcom'),
    cheatSheet: [
      'Перевожу деньги с Озона на Т-Банк по СБП',
      'Гашу платёж для беспроцентного периода',
      'После выписки возвращаю деньги на Озон',
    ].map(text => ({ id: uid(), text })),
  }
}

/**
 * История для примера: план как будто составлен три месяца назад — 31 500 ₽ в месяц,
 * 18 000 с зарплаты 6-го и 13 500 с аванса 20-го. В одном месяце внесено по плану,
 * в другом меньше, в третьем больше — чтобы было видно бейджи
 */
function exampleHistory(tbank: string, sovcom: string): JournalEntry[] {
  const now = ym()
  const rows: [number, number, string, number, number][] = [
    // [сколько месяцев назад, число, карта, запланировано, внесено]
    [3, 6, tbank, 18_000, 18_000],
    [3, 20, tbank, 8_500, 8_500],
    [3, 20, sovcom, 5_000, 5_000],
    [2, 6, tbank, 18_000, 18_000],
    [2, 20, tbank, 8_500, 4_500],
    [2, 20, sovcom, 5_000, 5_000],
    [1, 6, tbank, 18_000, 18_000],
    [1, 20, tbank, 8_500, 12_500],
    [1, 20, sovcom, 5_000, 5_000],
  ]
  return rows.map(([ago, day, cardId, planned, amount]): JournalEntry => {
    const month = addMonths(now, -ago)
    return { id: uid(), date: `${month}-${pad(day)}`, type: 'payment', cardId, amount, planned, auto: amount === planned, planKey: `${month}:pay:${cardId}:${day}` }
  }).reverse()
}
