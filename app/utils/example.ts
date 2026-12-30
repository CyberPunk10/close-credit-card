import type { AppState, Flow, JournalEntry, Step } from './types'
import { addMonths, isoDate, nextDayOfMonth, uid, ym } from './format'
import { emptyCard, emptyState } from './state'

/** Придуманные карты и доходы для режима «Пример». step — на каком шаге открыть */
export function exampleState(step: Step = 'plan'): AppState {
  const base = emptyState()
  const flow = (name: string, amount: number, day: number): Flow => ({ id: uid(), name, amount, day })
  return {
    ...base,
    cards: [
      {
        ...emptyCard(), id: 'tinkoff', name: 'Тинькофф', color: '#F2C230',
        limit: 200_000, debt: 160_000, nextDue: nextDayOfMonth(22), minPayment: 4_800, gracePayment: 80_000, apr: 61.9,
        note: 'Проверьте ставку и платежи в приложении банка.',
      },
      {
        ...emptyCard(), id: 'ozon', name: 'Озон', color: '#2D5BE3',
        limit: 100_000, debt: 0, nextDue: nextDayOfMonth(20),
        note: 'Проверьте ставку и платежи в приложении банка.',
      },
      {
        ...emptyCard(), id: 'sovcom', name: 'Совкомбанк', color: '#C4473A',
        limit: 120_000, debt: 60_000, nextDue: nextDayOfMonth(5), apr: 0,
        note: 'Снять можно 2 раза в месяц по 30 000 ₽ в разные дни, 500 ₽ за каждое снятие. Лимит и ставку укажите свои.',
      },
    ],
    incomes: [flow('Зарплата', 120_000, 10)],
    expenses: [
      flow('Жильё', 40_000, 1),
      flow('Продукты', 25_000, 1),
      flow('Транспорт', 5_000, 1),
      flow('Связь и интернет', 1_500, 15),
    ],
    settings: { ...base.settings, onboarded: true, step, autoThrough: isoDate() },
    journal: exampleHistory('tinkoff', 'sovcom'),
    cheatSheet: [
      'Перевожу деньги с Озона на Т-Банк по СБП',
      'Гашу платёж для беспроцентного периода',
      'После выписки возвращаю деньги на Озон',
    ].map(text => ({ id: uid(), text })),
  }
}

/**
 * История для примера: план как будто составлен три месяца назад.
 * В одном месяце внесено по плану, в другом меньше, в третьем больше — чтобы было видно бейджи.
 */
function exampleHistory(tbank: string, sovcom: string): JournalEntry[] {
  const now = ym()
  const rows: [number, string, number, number][] = [
    // [сколько месяцев назад, карта, запланировано, внесено]
    [3, tbank, 38_000, 38_000],
    [3, sovcom, 6_000, 6_000],
    [2, tbank, 38_000, 30_000],
    [2, sovcom, 6_000, 6_000],
    [1, tbank, 38_000, 45_000],
    [1, sovcom, 6_000, 6_000],
  ]
  return rows.map(([ago, cardId, planned, amount]): JournalEntry => {
    const month = addMonths(now, -ago)
    return { id: uid(), date: `${month}-10`, type: 'payment', cardId, amount, planned, auto: amount === planned, planKey: `${month}:pay:${cardId}` }
  }).reverse()
}
